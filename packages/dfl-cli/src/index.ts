#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { stdin as input, stdout as output } from "node:process";
import { Command } from "commander";
import {
  buildArticleCoordinate,
  buildLawCoordinate,
  createArticle,
  createLaw,
  parseCoordinate,
  serializeCoordinate,
  validateArticleSchema,
  validateLawSchema,
  validateTps,
  validateSemver,
  bumpLawMajor,
  bumpLawMinor,
  bumpLawPatch,
  bumpArticleMajor,
  bumpArticleMinor,
  bumpArticlePatch,
  type Article,
  type Law,
  type LawStatus,
  type ArticleType
} from "@nextera.one/openact-dfl-sdk";

const require = createRequire(import.meta.url);
const packageJson = require("../package.json") as { version: string };
const DEFAULT_TPS = "TPS.y0.M01.W01.D1.H00.m00";

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of input) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function readJsonFile<T>(path: string): Promise<T> {
  const content = await readFile(path, "utf8");
  return JSON.parse(content) as T;
}

function print(value: unknown): void {
  output.write(`${typeof value === "string" ? value : JSON.stringify(value, null, 2)}\n`);
}

function parseJsonMap(entries: string[] = []): Record<string, string> {
  return entries.reduce<Record<string, string>>((acc, item) => {
    const idx = item.indexOf("=");
    if (idx <= 0) {
      return acc;
    }
    acc[item.slice(0, idx)] = item.slice(idx + 1);
    return acc;
  }, {});
}

const program = new Command();
program
  .name("dfl")
  .description("OpenAct DFL CLI")
  .version(packageJson.version);

program
  .command("new")
  .description("Create a new law or article JSON template")
  .argument("<kind>", "law | article")
  .option("--id <id>", "stable id")
  .option("--law-id <lawId>", "law id for article")
  .option("--title <title>", "title")
  .option("--version <version>", "semver", "1.0.0")
  .option("--status <status>", "lifecycle status", "draft")
  .option("--article-type <articleType>", "article type", "obligation")
  .option("--content <content>", "article content", "")
  .option("--out <path>", "write output to file")
  .action(async (kind, opts) => {
    if (kind === "law") {
      const law = createLaw({
        law_id: opts.id,
        version: opts.version,
        title: opts.title,
        status: opts.status as LawStatus,
        created_tps: DEFAULT_TPS,
        articles: []
      });

      if (opts.out) {
        await writeFile(opts.out, `${JSON.stringify(law, null, 2)}\n`);
        print(`Wrote ${opts.out}`);
        return;
      }

      print(law);
      return;
    }

    if (kind === "article") {
      const article = createArticle({
        law_id: opts.lawId,
        article_id: opts.id,
        version: opts.version,
        article_type: opts.articleType as ArticleType,
        title: opts.title,
        content: opts.content,
        status: opts.status as LawStatus,
        created_tps: DEFAULT_TPS
      });

      if (opts.out) {
        await writeFile(opts.out, `${JSON.stringify(article, null, 2)}\n`);
        print(`Wrote ${opts.out}`);
        return;
      }

      print(article);
      return;
    }

    throw new Error(`Unsupported kind: ${kind}`);
  });

program
  .command("validate")
  .description("Validate a law/article JSON file or stdin")
  .option("--type <type>", "law | article", "law")
  .option("--file <path>", "JSON path")
  .option("--stdin", "read JSON from stdin")
  .option("--json", "JSON output")
  .action(async (opts) => {
    const source = opts.stdin ? await readStdin() : await readFile(opts.file, "utf8");
    const data = JSON.parse(source) as Law | Article;

    const validation = opts.type === "article"
      ? validateArticleSchema(data as Article)
      : validateLawSchema(data as Law);

    if (opts.json) {
      print(validation);
    } else if (validation.ok) {
      print("Validation OK");
    } else {
      for (const err of validation.errors) {
        print(`${err.code}: ${err.message}${err.path ? ` (${err.path})` : ""}`);
      }
    }

    if (!validation.ok) {
      process.exitCode = 1;
    }
  });

program
  .command("parse")
  .description("Parse a coordinate")
  .argument("<coordinate>")
  .option("--json", "output JSON")
  .action((coordinate, opts) => {
    const parsed = parseCoordinate(coordinate);
    if (opts.json) {
      print(parsed);
      return;
    }

    print(`Law: ${parsed.law_id}@${parsed.law_version}`);
    if (parsed.article_id && parsed.article_version) {
      print(`Article: ${parsed.article_id}@${parsed.article_version}`);
    }
    if (parsed.tps) {
      print(`TPS: ${parsed.tps}`);
    }
    print(`Canonical: ${parsed.canonical_string}`);
  });

program
  .command("format")
  .description("Format a coordinate to canonical form")
  .argument("<coordinate>")
  .action((coordinate) => {
    const canonical = serializeCoordinate(parseCoordinate(coordinate));
    print(canonical);
  });

program
  .command("coordinate")
  .description("Build coordinates")
  .command("build")
  .requiredOption("--law <lawId>", "law id")
  .requiredOption("--law-version <lawVersion>", "law version")
  .option("--article <articleId>", "article id")
  .option("--article-version <articleVersion>", "article version")
  .option("--tps <tps>", "TPS value")
  .option("--context <pair...>", "key=value context entries")
  .action((opts) => {
    if (opts.tps) {
      const tpsValid = validateTps(opts.tps);
      if (!tpsValid.ok) {
        throw new Error(tpsValid.errors[0]?.message ?? "Invalid TPS value");
      }
    }

    if (opts.article || opts.articleVersion) {
      const coordinate = buildArticleCoordinate({
        law_id: opts.law,
        law_version: opts.lawVersion,
        article_id: opts.article,
        article_version: opts.articleVersion,
        tps: opts.tps,
        context: parseJsonMap(opts.context)
      });
      print(coordinate);
      return;
    }

    print(buildLawCoordinate(opts.law, opts.lawVersion, opts.tps));
  });

program
  .command("version")
  .description("Version helpers")
  .command("bump")
  .requiredOption("--kind <kind>", "law | article")
  .requiredOption("--part <part>", "major | minor | patch")
  .requiredOption("--version <version>", "current semver")
  .action((opts) => {
    const semverValid = validateSemver(opts.version);
    if (!semverValid.ok) {
      throw new Error(semverValid.errors[0]?.message ?? "Invalid semver");
    }

    const handlers = {
      law: {
        major: bumpLawMajor,
        minor: bumpLawMinor,
        patch: bumpLawPatch
      },
      article: {
        major: bumpArticleMajor,
        minor: bumpArticleMinor,
        patch: bumpArticlePatch
      }
    } as const;

    const kindHandlers = handlers[opts.kind as "law" | "article"];
    if (!kindHandlers) {
      throw new Error(`Unsupported kind: ${opts.kind}`);
    }

    const bumpFn = kindHandlers[opts.part as "major" | "minor" | "patch"];
    if (!bumpFn) {
      throw new Error(`Unsupported part: ${opts.part}`);
    }

    print(bumpFn(opts.version));
  });

program
  .command("inspect")
  .description("Print summary of a law/article JSON file")
  .requiredOption("--file <path>", "JSON path")
  .option("--type <type>", "law | article", "law")
  .action(async (opts) => {
    const data = await readJsonFile<Law | Article>(opts.file);

    if (opts.type === "article") {
      const article = data as Article;
      print({
        kind: "article",
        law_id: article.law_id,
        article_id: article.article_id,
        version: article.version,
        article_type: article.article_type,
        status: article.status,
        conditions_count: article.conditions?.length ?? 0
      });
      return;
    }

    const law = data as Law;
    print({
      kind: "law",
      law_id: law.law_id,
      version: law.version,
      status: law.status,
      title: law.title,
      articles_count: law.articles.length,
      tags: law.tags ?? []
    });
  });

program.parseAsync(process.argv).catch((error) => {
  output.write(`Error: ${error instanceof Error ? error.message : "Unknown error"}\n`);
  process.exit(1);
});
