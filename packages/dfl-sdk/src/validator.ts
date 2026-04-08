import {
  ARTICLE_TYPES,
  LAW_STATUSES,
  type Article,
  type Law,
  type LawStatus,
  type ValidationError,
  type ValidationResult
} from "@nextera.one/openact-dfl-types";
import { parseCoordinateSafe } from "./parser.js";
import { isValidTps } from "./tps.js";

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const TRANSITIONS: Record<LawStatus, LawStatus[]> = {
  draft: ["review"],
  review: ["approved", "draft"],
  approved: ["active", "review"],
  active: ["suspended", "deprecated"],
  suspended: ["active", "deprecated"],
  deprecated: ["retired"],
  retired: []
};

function result(errors: ValidationError[]): ValidationResult {
  return {
    ok: errors.length === 0,
    errors
  };
}

export function validateSemver(value: string): ValidationResult {
  const errors: ValidationError[] = [];
  if (!SEMVER_RE.test(value)) {
    errors.push({
      code: "DFL_VERSION_INVALID",
      message: `Invalid semver: ${value}`,
      path: "version"
    });
  }
  return result(errors);
}

export function validateTps(value: string): ValidationResult {
  const errors: ValidationError[] = [];
  if (!isValidTps(value)) {
    errors.push({
      code: "DFL_TPS_INVALID",
      message: `Invalid TPS value: ${value}`,
      path: "tps"
    });
  }
  return result(errors);
}

export function validateCoordinateSyntax(value: string): ValidationResult {
  const parsed = parseCoordinateSafe(value);
  return result(parsed.errors);
}

export function validateLifecycleTransition(from: LawStatus, to: LawStatus): ValidationResult {
  const allowed = TRANSITIONS[from] ?? [];
  if (allowed.includes(to)) {
    return result([]);
  }

  return result([
    {
      code: "DFL_STATE_TRANSITION_INVALID",
      message: `Transition ${from} -> ${to} is not allowed`,
      path: "status"
    }
  ]);
}

export function validateArticleSchema(article: Article): ValidationResult {
  const errors: ValidationError[] = [];

  if (!article.law_id) {
    errors.push({ code: "DFL_SCHEMA_INVALID", message: "article.law_id is required", path: "law_id" });
  }
  if (!article.article_id) {
    errors.push({
      code: "DFL_SCHEMA_INVALID",
      message: "article.article_id is required",
      path: "article_id"
    });
  }
  if (!ARTICLE_TYPES.includes(article.article_type)) {
    errors.push({
      code: "DFL_ARTICLE_TYPE_INVALID",
      message: `Invalid article_type: ${article.article_type}`,
      path: "article_type"
    });
  }
  if (!LAW_STATUSES.includes(article.status)) {
    errors.push({
      code: "DFL_SCHEMA_INVALID",
      message: `Invalid article status: ${article.status}`,
      path: "status"
    });
  }

  errors.push(...validateSemver(article.version).errors.map((e) => ({ ...e, path: "version" })));
  errors.push(...validateTps(article.created_tps).errors.map((e) => ({ ...e, path: "created_tps" })));

  if (article.effective_tps) {
    errors.push(...validateTps(article.effective_tps).errors.map((e) => ({ ...e, path: "effective_tps" })));
  }

  return result(errors);
}

export function validateArticleBelongsToLaw(law: Law, article: Article): ValidationResult {
  if (law.law_id === article.law_id) {
    return result([]);
  }

  return result([
    {
      code: "DFL_ARTICLE_MEMBERSHIP_INVALID",
      message: `Article ${article.article_id} does not belong to law ${law.law_id}`,
      path: "article.law_id"
    }
  ]);
}

export function validateLawSchema(law: Law): ValidationResult {
  const errors: ValidationError[] = [];

  if (!law.law_id) {
    errors.push({ code: "DFL_SCHEMA_INVALID", message: "law_id is required", path: "law_id" });
  }
  if (!law.title) {
    errors.push({ code: "DFL_SCHEMA_INVALID", message: "title is required", path: "title" });
  }
  if (!LAW_STATUSES.includes(law.status)) {
    errors.push({ code: "DFL_SCHEMA_INVALID", message: `Invalid status: ${law.status}`, path: "status" });
  }

  errors.push(...validateSemver(law.version).errors.map((e) => ({ ...e, path: "version" })));
  errors.push(...validateTps(law.created_tps).errors.map((e) => ({ ...e, path: "created_tps" })));

  if (law.effective_tps) {
    errors.push(...validateTps(law.effective_tps).errors.map((e) => ({ ...e, path: "effective_tps" })));
  }

  if (!Array.isArray(law.articles)) {
    errors.push({ code: "DFL_SCHEMA_INVALID", message: "articles must be an array", path: "articles" });
    return result(errors);
  }

  for (const [idx, article] of law.articles.entries()) {
    const articleValidation = validateArticleSchema(article);
    errors.push(...articleValidation.errors.map((e) => ({ ...e, path: `articles[${idx}].${e.path ?? ""}` })));

    const membership = validateArticleBelongsToLaw(law, article);
    errors.push(...membership.errors.map((e) => ({ ...e, path: `articles[${idx}].law_id` })));
  }

  return result(errors);
}
