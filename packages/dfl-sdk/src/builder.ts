import type {
  Article,
  Condition,
  ConditionOperator,
  DFLCoordinate,
  Law,
  LawStatus
} from "@nextera.one/openact-dfl-types";
import { serializeCoordinate } from "./serializer.js";
import { buildContextFragment } from "./context.js";

const DEFAULT_TPS = "TPS.y0.M01.W01.D1.H00.m00";

export function createLaw(input: Partial<Law> & Pick<Law, "law_id" | "version" | "title">): Law {
  return {
    law_id: input.law_id,
    version: input.version,
    title: input.title,
    description: input.description,
    tags: input.tags ?? [],
    status: (input.status ?? "draft") as LawStatus,
    created_tps: input.created_tps ?? DEFAULT_TPS,
    effective_tps: input.effective_tps,
    updated_tps: input.updated_tps,
    retired_tps: input.retired_tps,
    change_note: input.change_note,
    previous_version_id: input.previous_version_id,
    supersedes: input.supersedes,
    replaced_by: input.replaced_by,
    articles: input.articles ?? []
  };
}

export function createArticle(
  input: Partial<Article> &
    Pick<Article, "law_id" | "article_id" | "version" | "article_type" | "title" | "content">
): Article {
  return {
    law_id: input.law_id,
    article_id: input.article_id,
    version: input.version,
    article_type: input.article_type,
    title: input.title,
    content: input.content,
    target: input.target ?? [],
    tags: input.tags ?? [],
    conditions: input.conditions ?? [],
    status: input.status ?? "draft",
    created_tps: input.created_tps ?? DEFAULT_TPS,
    effective_tps: input.effective_tps,
    updated_tps: input.updated_tps,
    retired_tps: input.retired_tps,
    change_note: input.change_note,
    previous_version_id: input.previous_version_id,
    supersedes: input.supersedes,
    replaced_by: input.replaced_by
  };
}

export function createCondition(
  field: string,
  operator: ConditionOperator,
  value?: Condition["value"]
): Condition {
  return {
    field,
    operator,
    value
  };
}

export function buildCoordinate(input: DFLCoordinate): string {
  return serializeCoordinate(input);
}

export function buildLawCoordinate(law_id: string, law_version: string, tps?: string): string {
  return buildCoordinate({ law_id, law_version, tps });
}

export function buildArticleCoordinate(input: {
  law_id: string;
  law_version: string;
  article_id: string;
  article_version: string;
  tps?: string;
  context?: DFLCoordinate["context"];
}): string {
  return buildCoordinate(input);
}

export { buildContextFragment };
