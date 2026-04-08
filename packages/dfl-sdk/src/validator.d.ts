import { type Article, type Law, type LawStatus, type ValidationResult } from "@nextera.one/openact-dfl-types";
export declare function validateSemver(value: string): ValidationResult;
export declare function validateTps(value: string): ValidationResult;
export declare function validateCoordinateSyntax(value: string): ValidationResult;
export declare function validateLifecycleTransition(from: LawStatus, to: LawStatus): ValidationResult;
export declare function validateArticleSchema(article: Article): ValidationResult;
export declare function validateArticleBelongsToLaw(law: Law, article: Article): ValidationResult;
export declare function validateLawSchema(law: Law): ValidationResult;
