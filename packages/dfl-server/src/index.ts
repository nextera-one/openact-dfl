import cors from "cors";
import express from "express";
import { createRequire } from "node:module";
import {
  compareTps,
  parseCoordinate,
  resolveVersionAt,
  validateArticleBelongsToLaw,
  validateArticleSchema,
  validateLawSchema,
  validateTps,
  type Article,
  type Law
} from "@nextera.one/openact-dfl-sdk";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const require = createRequire(import.meta.url);
const openlogs = (() => {
  try {
    return require("@nextera.one/openlogs") as Record<string, unknown>;
  } catch {
    return {} as Record<string, unknown>;
  }
})();

const lawsById = new Map<string, Map<string, Law>>();
const articlesById = new Map<string, Map<string, Article>>();

function pickLogFunction(): ((entry: unknown) => void) | undefined {
  const ref = openlogs as unknown as Record<string, unknown>;
  const names = ["log", "emit", "track", "write"];

  for (const name of names) {
    const candidate = ref[name];
    if (typeof candidate === "function") {
      return candidate as (entry: unknown) => void;
    }
  }

  if (ref.default && typeof ref.default === "object") {
    const defaultRef = ref.default as Record<string, unknown>;
    for (const name of names) {
      const candidate = defaultRef[name];
      if (typeof candidate === "function") {
        return candidate as (entry: unknown) => void;
      }
    }
  }

  return undefined;
}

const openLogsWriter = pickLogFunction();

function audit(event: string, payload: Record<string, unknown>, level: "info" | "error" = "info"): void {
  const entry = {
    source: "@nextera.one/openact-dfl-server",
    event,
    level,
    timestamp: new Date().toISOString(),
    payload
  };

  if (openLogsWriter) {
    try {
      openLogsWriter(entry);
      return;
    } catch {
      // fall through to console
    }
  }

  if (level === "error") {
    // eslint-disable-next-line no-console
    console.error("[OpenLogsFallback]", entry);
  } else {
    // eslint-disable-next-line no-console
    console.log("[OpenLogsFallback]", entry);
  }
}

function ensureLawVersions(lawId: string): Map<string, Law> {
  const existing = lawsById.get(lawId);
  if (existing) {
    return existing;
  }

  const map = new Map<string, Law>();
  lawsById.set(lawId, map);
  return map;
}

function ensureArticleVersions(articleId: string): Map<string, Article> {
  const existing = articlesById.get(articleId);
  if (existing) {
    return existing;
  }

  const map = new Map<string, Article>();
  articlesById.set(articleId, map);
  return map;
}

function listLawVersions(lawId: string): Law[] {
  const versions = Array.from((lawsById.get(lawId) ?? new Map()).values());
  return versions.sort((a, b) => compareTps(a.effective_tps ?? a.created_tps, b.effective_tps ?? b.created_tps));
}

function listArticleVersions(articleId: string): Article[] {
  const versions = Array.from((articlesById.get(articleId) ?? new Map()).values());
  return versions.sort((a, b) => compareTps(a.effective_tps ?? a.created_tps, b.effective_tps ?? b.created_tps));
}

function latestLawVersion(lawId: string): Law | undefined {
  const versions = listLawVersions(lawId);
  return versions.at(-1);
}

function latestArticleVersion(articleId: string): Article | undefined {
  const versions = listArticleVersions(articleId);
  return versions.at(-1);
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "@nextera.one/openact-dfl-server" });
});

app.post("/laws", (req, res) => {
  const law = req.body as Law;
  const validation = validateLawSchema(law);

  if (!validation.ok) {
    audit("law.validation_failed", { law_id: law.law_id, version: law.version, errors: validation.errors }, "error");
    res.status(400).json({ ok: false, errors: validation.errors });
    return;
  }

  const versions = ensureLawVersions(law.law_id);
  versions.set(law.version, law);

  for (const article of law.articles) {
    ensureArticleVersions(article.article_id).set(article.version, article);
  }

  audit("law.created", { law_id: law.law_id, version: law.version });
  res.status(201).json({ ok: true, law });
});

app.get("/laws", (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const tag = typeof req.query.tag === "string" ? req.query.tag : undefined;
  const effectiveTps =
    typeof req.query.effective_tps === "string" ? req.query.effective_tps : undefined;

  if (effectiveTps) {
    const tpsValidation = validateTps(effectiveTps);
    if (!tpsValidation.ok) {
      res.status(400).json(tpsValidation);
      return;
    }
  }

  const allLaws = Array.from(lawsById.keys())
    .map((lawId) => latestLawVersion(lawId))
    .filter((law): law is Law => Boolean(law));

  const filtered = allLaws.filter((law) => {
    if (status && law.status !== status) {
      return false;
    }
    if (tag && !(law.tags ?? []).includes(tag)) {
      return false;
    }
    if (effectiveTps && compareTps(law.effective_tps ?? law.created_tps, effectiveTps) > 0) {
      return false;
    }
    return true;
  });

  res.json(filtered);
});

app.get("/laws/:lawId", (req, res) => {
  const { lawId } = req.params;
  const version = typeof req.query.version === "string" ? req.query.version : undefined;

  const law = version ? lawsById.get(lawId)?.get(version) : latestLawVersion(lawId);
  if (!law) {
    audit("law.not_found", { law_id: lawId, version }, "error");
    res.status(404).json({ ok: false, message: "Law not found" });
    return;
  }

  res.json(law);
});

app.get("/laws/:lawId/versions", (req, res) => {
  const { lawId } = req.params;
  res.json(listLawVersions(lawId));
});

app.get("/laws/:lawId/active", (req, res) => {
  const { lawId } = req.params;
  const tps = typeof req.query.tps === "string" ? req.query.tps : undefined;
  const versions = listLawVersions(lawId);

  const law = tps ? resolveVersionAt(versions, tps) : versions.at(-1);
  if (!law) {
    audit("law.active_not_found", { law_id: lawId, tps }, "error");
    res.status(404).json({ ok: false, message: "No active law version found" });
    return;
  }

  res.json(law);
});

app.post("/laws/:lawId/versions", (req, res) => {
  const { lawId } = req.params;
  const law = req.body as Law;

  if (law.law_id !== lawId) {
    audit("law.version_mismatch", { law_id_param: lawId, law_id_body: law.law_id }, "error");
    res.status(400).json({ ok: false, message: "law_id mismatch" });
    return;
  }

  const validation = validateLawSchema(law);
  if (!validation.ok) {
    audit("law.validation_failed", { law_id: law.law_id, version: law.version, errors: validation.errors }, "error");
    res.status(400).json({ ok: false, errors: validation.errors });
    return;
  }

  ensureLawVersions(lawId).set(law.version, law);
  audit("law.version_created", { law_id: law.law_id, version: law.version });
  res.status(201).json({ ok: true, law });
});

app.post("/laws/:lawId/articles", (req, res) => {
  const { lawId } = req.params;
  const article = req.body as Article;
  const law = latestLawVersion(lawId);

  if (!law) {
    audit("article.law_not_found", { law_id: lawId, article_id: article.article_id }, "error");
    res.status(404).json({ ok: false, message: "Law not found" });
    return;
  }

  const articleValidation = validateArticleSchema(article);
  if (!articleValidation.ok) {
    audit("article.validation_failed", { article_id: article.article_id, version: article.version, errors: articleValidation.errors }, "error");
    res.status(400).json({ ok: false, errors: articleValidation.errors });
    return;
  }

  const relationValidation = validateArticleBelongsToLaw(law, article);
  if (!relationValidation.ok) {
    audit("article.law_membership_invalid", { article_id: article.article_id, law_id: article.law_id, errors: relationValidation.errors }, "error");
    res.status(400).json({ ok: false, errors: relationValidation.errors });
    return;
  }

  ensureArticleVersions(article.article_id).set(article.version, article);
  audit("article.created", { article_id: article.article_id, version: article.version, law_id: article.law_id });
  res.status(201).json({ ok: true, article });
});

app.get("/articles/:articleId", (req, res) => {
  const { articleId } = req.params;
  const version = typeof req.query.version === "string" ? req.query.version : undefined;

  const article = version
    ? articlesById.get(articleId)?.get(version)
    : latestArticleVersion(articleId);

  if (!article) {
    audit("article.not_found", { article_id: articleId, version }, "error");
    res.status(404).json({ ok: false, message: "Article not found" });
    return;
  }

  res.json(article);
});

app.get("/articles/:articleId/versions", (req, res) => {
  res.json(listArticleVersions(req.params.articleId));
});

app.get("/articles/:articleId/active", (req, res) => {
  const { articleId } = req.params;
  const tps = typeof req.query.tps === "string" ? req.query.tps : undefined;
  const versions = listArticleVersions(articleId);

  const article = tps ? resolveVersionAt(versions, tps) : versions.at(-1);
  if (!article) {
    audit("article.active_not_found", { article_id: articleId, tps }, "error");
    res.status(404).json({ ok: false, message: "No active article version found" });
    return;
  }

  res.json(article);
});

app.get("/coordinates/resolve", (req, res) => {
  const coordinate = typeof req.query.coordinate === "string" ? req.query.coordinate : "";
  const kind = typeof req.query.kind === "string" ? req.query.kind : "auto";

  try {
    const parsed = parseCoordinate(coordinate);
    audit("coordinate.resolved", { coordinate: parsed.canonical_string, kind });

    if (kind === "law" || (kind === "auto" && parsed.is_law_only)) {
      const law = lawsById.get(parsed.law_id)?.get(parsed.law_version);
      if (!law) {
        audit("coordinate.law_not_found", { coordinate: parsed.canonical_string }, "error");
        res.status(404).json({ ok: false, message: "Law not found" });
        return;
      }
      res.json(law);
      return;
    }

    const article = articlesById.get(parsed.article_id ?? "")?.get(parsed.article_version ?? "");
    if (!article) {
      audit("coordinate.article_not_found", { coordinate: parsed.canonical_string }, "error");
      res.status(404).json({ ok: false, message: "Article not found" });
      return;
    }

    res.json(article);
  } catch (error) {
    audit("coordinate.invalid", { coordinate, message: error instanceof Error ? error.message : "Invalid coordinate" }, "error");
    res.status(400).json({ ok: false, message: error instanceof Error ? error.message : "Invalid coordinate" });
  }
});

app.post("/coordinates/parse", (req, res) => {
  const coordinate = typeof req.body.coordinate === "string" ? req.body.coordinate : "";

  try {
    const parsed = parseCoordinate(coordinate);
    audit("coordinate.parsed", { coordinate: parsed.canonical_string });
    res.json({ ok: true, parsed });
  } catch (error) {
    audit("coordinate.parse_failed", { coordinate, message: error instanceof Error ? error.message : "Invalid coordinate" }, "error");
    res.status(400).json({ ok: false, message: error instanceof Error ? error.message : "Invalid coordinate" });
  }
});

app.post("/validate/law", (req, res) => {
  const validation = validateLawSchema(req.body as Law);
  if (!validation.ok) {
    audit("law.validation_failed", { errors: validation.errors }, "error");
  }
  res.status(validation.ok ? 200 : 400).json(validation);
});

app.post("/validate/article", (req, res) => {
  const validation = validateArticleSchema(req.body as Article);
  if (!validation.ok) {
    audit("article.validation_failed", { errors: validation.errors }, "error");
  }
  res.status(validation.ok ? 200 : 400).json(validation);
});

app.post("/compare", (req, res) => {
  const left = req.body.left as Record<string, unknown>;
  const right = req.body.right as Record<string, unknown>;

  const allKeys = Array.from(new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})]));
  const changes = allKeys
    .map((key) => ({
      key,
      left: left?.[key],
      right: right?.[key]
    }))
    .filter((row) => JSON.stringify(row.left) !== JSON.stringify(row.right));

  const human = changes.map((c) => `${c.key}: ${JSON.stringify(c.left)} -> ${JSON.stringify(c.right)}`);
  audit("compare.executed", { changes_count: changes.length });
  res.json({
    machine: changes,
    human
  });
});

const port = Number(process.env.PORT ?? 3010);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[DFL Server] listening on http://localhost:${port}`);
});
