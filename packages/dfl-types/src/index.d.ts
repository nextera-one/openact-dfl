export declare const DFL_SPEC_VERSION: "DFL-1.0.0";
export declare const DFL_COORDINATE_PREFIX: "dfl://";
export declare const ARTICLE_TYPES: readonly ["right", "obligation", "prohibition", "system", "constraint", "declaration"];
export type ArticleType = (typeof ARTICLE_TYPES)[number];
export declare const LAW_STATUSES: readonly ["draft", "review", "approved", "active", "suspended", "deprecated", "retired"];
export type LawStatus = (typeof LAW_STATUSES)[number];
export type ArticleStatus = LawStatus;
export declare const DFL_ERROR_CODES: readonly ["DFL_COORDINATE_INVALID", "DFL_VERSION_INVALID", "DFL_TPS_INVALID", "DFL_ARTICLE_TYPE_INVALID", "DFL_CONTEXT_INVALID", "DFL_SCHEMA_INVALID", "DFL_STATE_TRANSITION_INVALID", "DFL_ARTICLE_MEMBERSHIP_INVALID"];
export type DflErrorCode = (typeof DFL_ERROR_CODES)[number];
export type ConditionOperator = "=" | "!=" | ">" | "<" | ">=" | "<=" | "in" | "not_in" | "exists" | "not_exists";
export type ConditionGroupOperator = "AND" | "OR" | "NOT";
export type ContextValue = string | number | boolean;
export interface DFLContext {
    [key: string]: ContextValue;
}
export interface Condition {
    field: string;
    operator: ConditionOperator;
    value?: ContextValue | ContextValue[];
}
export interface ConditionGroup {
    op: ConditionGroupOperator;
    conditions: Array<Condition | ConditionGroup>;
}
export interface LifecycleFields {
    status: LawStatus;
    created_tps: string;
    effective_tps?: string;
    updated_tps?: string;
    retired_tps?: string;
    change_note?: string;
}
export interface VersionLineage {
    previous_version_id?: string;
    supersedes?: string;
    replaced_by?: string;
}
export interface Article extends LifecycleFields, VersionLineage {
    law_id: string;
    article_id: string;
    version: string;
    article_type: ArticleType;
    title: string;
    content: string;
    target?: string[];
    tags?: string[];
    conditions?: Array<Condition | ConditionGroup>;
}
export interface Law extends LifecycleFields, VersionLineage {
    law_id: string;
    version: string;
    title: string;
    description?: string;
    tags?: string[];
    articles: Article[];
}
export interface DFLCoordinate {
    law_id: string;
    law_version: string;
    article_id?: string;
    article_version?: string;
    tps?: string;
    context?: DFLContext;
}
export interface ParsedCoordinate extends DFLCoordinate {
    canonical_string: string;
    is_law_only: boolean;
    is_article_ref: boolean;
}
export interface ValidationError {
    code: DflErrorCode;
    message: string;
    path?: string;
}
export interface ValidationResult {
    ok: boolean;
    errors: ValidationError[];
}
export interface ParseResult {
    ok: boolean;
    value?: ParsedCoordinate;
    errors: ValidationError[];
}
