import type { Article, Condition, ConditionOperator, DFLCoordinate, Law } from "@nextera.one/openact-dfl-types";
import { buildContextFragment } from "./context.js";
export declare function createLaw(input: Partial<Law> & Pick<Law, "law_id" | "version" | "title">): Law;
export declare function createArticle(input: Partial<Article> & Pick<Article, "law_id" | "article_id" | "version" | "article_type" | "title" | "content">): Article;
export declare function createCondition(field: string, operator: ConditionOperator, value?: Condition["value"]): Condition;
export declare function buildCoordinate(input: DFLCoordinate): string;
export declare function buildLawCoordinate(law_id: string, law_version: string, tps?: string): string;
export declare function buildArticleCoordinate(input: {
    law_id: string;
    law_version: string;
    article_id: string;
    article_version: string;
    tps?: string;
    context?: DFLCoordinate["context"];
}): string;
export { buildContextFragment };
