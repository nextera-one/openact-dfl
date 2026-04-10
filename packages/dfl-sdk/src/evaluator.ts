/**
 * DFL Condition Evaluator
 *
 * Runtime evaluation engine that takes a set of conditions (from an Article)
 * and a runtime context, then produces a PERMIT / DENY / CONDITIONAL decision.
 */

import type {
  Article,
  Condition,
  ConditionGroup,
  ConditionGroupOperator,
  ConditionOperator,
  ContextValue,
  DFLContext,
  Law,
} from "@nextera.one/openact-dfl-types";
import { isActiveAt } from "./tps.js";

// ────────────────────────────────────────────────────────────────────────────
// Decision types
// ────────────────────────────────────────────────────────────────────────────

export type EvaluationDecision = "PERMIT" | "DENY" | "NOT_APPLICABLE";

export interface EvaluationTrace {
  field?: string;
  operator?: string;
  expected?: unknown;
  actual?: unknown;
  result: boolean;
  children?: EvaluationTrace[];
  groupOp?: ConditionGroupOperator;
}

export interface EvaluationResult {
  decision: EvaluationDecision;
  article_id: string;
  article_type: string;
  traces: EvaluationTrace[];
  reason?: string;
}

export interface LawEvaluationResult {
  final_decision: EvaluationDecision;
  results: EvaluationResult[];
  denied: EvaluationResult[];
  permitted: EvaluationResult[];
  obligations: EvaluationResult[];
}

// ────────────────────────────────────────────────────────────────────────────
// Execution-facing summary
// ────────────────────────────────────────────────────────────────────────────

export type ExecutionDecision = "allow" | "deny" | "conditional";

export interface ExecutionArticleSummary {
  article_id: string;
  article_type: string;
  decision: EvaluationDecision;
  reason?: string;
}

export interface ExecutionEvaluationOptions {
  /**
   * How to treat a law set that has no applicable PERMIT / DENY result.
   * Default: `conditional` so callers can still fail closed while preserving
   * the distinction between an explicit denial and a missing legal basis.
   */
  notApplicableDecision?: ExecutionDecision;
}

export interface ExecutionEvaluationResult {
  decision: ExecutionDecision;
  reason: string;
  explanation: string;
  final_decision: EvaluationDecision;
  denied: ExecutionArticleSummary[];
  permitted: ExecutionArticleSummary[];
  required: ExecutionArticleSummary[];
  applicable: ExecutionArticleSummary[];
  raw: LawEvaluationResult;
}

// ────────────────────────────────────────────────────────────────────────────
// Single condition evaluation
// ────────────────────────────────────────────────────────────────────────────

function resolveContextValue(context: DFLContext, field: string): ContextValue | undefined {
  return context[field];
}

function coerceNumber(value: ContextValue | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function evaluateCondition(
  condition: Condition,
  context: DFLContext,
): { result: boolean; trace: EvaluationTrace } {
  const actual = resolveContextValue(context, condition.field);
  const op = condition.operator;
  const expected = condition.value;

  let result = false;

  switch (op) {
    case "exists":
      result = actual !== undefined;
      break;

    case "not_exists":
      result = actual === undefined;
      break;

    case "=":
      result = actual !== undefined && String(actual) === String(expected);
      break;

    case "!=":
      result = actual === undefined || String(actual) !== String(expected);
      break;

    case ">": {
      const a = coerceNumber(actual);
      const b = coerceNumber(expected as ContextValue);
      result = a !== undefined && b !== undefined && a > b;
      break;
    }

    case "<": {
      const a = coerceNumber(actual);
      const b = coerceNumber(expected as ContextValue);
      result = a !== undefined && b !== undefined && a < b;
      break;
    }

    case ">=": {
      const a = coerceNumber(actual);
      const b = coerceNumber(expected as ContextValue);
      result = a !== undefined && b !== undefined && a >= b;
      break;
    }

    case "<=": {
      const a = coerceNumber(actual);
      const b = coerceNumber(expected as ContextValue);
      result = a !== undefined && b !== undefined && a <= b;
      break;
    }

    case "in": {
      if (!Array.isArray(expected)) {
        result = false;
      } else {
        result =
          actual !== undefined &&
          expected.some((v) => String(v) === String(actual));
      }
      break;
    }

    case "not_in": {
      if (!Array.isArray(expected)) {
        result = true;
      } else {
        result =
          actual === undefined ||
          !expected.some((v) => String(v) === String(actual));
      }
      break;
    }

    default: {
      result = false;
    }
  }

  return {
    result,
    trace: {
      field: condition.field,
      operator: op,
      expected,
      actual,
      result,
    },
  };
}

// ────────────────────────────────────────────────────────────────────────────
// Condition group evaluation (recursive)
// ────────────────────────────────────────────────────────────────────────────

function isConditionGroup(
  node: Condition | ConditionGroup,
): node is ConditionGroup {
  return "op" in node && "conditions" in node;
}

function evaluateNode(
  node: Condition | ConditionGroup,
  context: DFLContext,
): { result: boolean; trace: EvaluationTrace } {
  if (!isConditionGroup(node)) {
    return evaluateCondition(node, context);
  }

  const children: EvaluationTrace[] = [];
  const results: boolean[] = [];

  for (const child of node.conditions) {
    const { result, trace } = evaluateNode(child, context);
    children.push(trace);
    results.push(result);
  }

  let groupResult: boolean;

  switch (node.op) {
    case "AND":
      groupResult = results.length > 0 && results.every(Boolean);
      break;
    case "OR":
      groupResult = results.some(Boolean);
      break;
    case "NOT":
      groupResult =
        results.length > 0 && results.every((r) => !r);
      break;
    default: {
      groupResult = false;
    }
  }

  return {
    result: groupResult,
    trace: {
      groupOp: node.op,
      result: groupResult,
      children,
    },
  };
}

// ────────────────────────────────────────────────────────────────────────────
// Article evaluation
// ────────────────────────────────────────────────────────────────────────────

export function evaluateArticle(
  article: Article,
  context: DFLContext,
  tps?: string,
): EvaluationResult {
  // If TPS is provided, check if article is active at that time
  if (tps && !isActiveAt(article, tps)) {
    return {
      decision: "NOT_APPLICABLE",
      article_id: article.article_id,
      article_type: article.article_type,
      traces: [],
      reason: "Article not active at given TPS",
    };
  }

  // If article has no conditions, it applies unconditionally
  if (!article.conditions || article.conditions.length === 0) {
    const decision = articleTypeToDecision(article.article_type, true);
    return {
      decision,
      article_id: article.article_id,
      article_type: article.article_type,
      traces: [],
      reason: "No conditions — applies unconditionally",
    };
  }

  // Evaluate all conditions as implicit AND
  const traces: EvaluationTrace[] = [];
  const results: boolean[] = [];

  for (const node of article.conditions) {
    const { result, trace } = evaluateNode(node, context);
    traces.push(trace);
    results.push(result);
  }

  const allPass = results.every(Boolean);
  const decision = articleTypeToDecision(article.article_type, allPass);

  return {
    decision,
    article_id: article.article_id,
    article_type: article.article_type,
    traces,
    reason: allPass
      ? "All conditions satisfied"
      : "One or more conditions failed",
  };
}

function articleTypeToDecision(
  articleType: string,
  conditionsMet: boolean,
): EvaluationDecision {
  switch (articleType) {
    case "right":
      return conditionsMet ? "PERMIT" : "DENY";
    case "obligation":
      // Obligation: if conditions met, it's something that MUST happen
      return conditionsMet ? "PERMIT" : "DENY";
    case "prohibition":
      // Prohibition: if conditions met, the action is DENIED
      return conditionsMet ? "DENY" : "PERMIT";
    case "constraint":
      return conditionsMet ? "PERMIT" : "DENY";
    case "system":
      return conditionsMet ? "PERMIT" : "DENY";
    case "declaration":
      // Declaration is informational — always permit but mark as applicable
      return conditionsMet ? "PERMIT" : "NOT_APPLICABLE";
    default:
      return "NOT_APPLICABLE";
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Law evaluation (multi-article)
// ────────────────────────────────────────────────────────────────────────────

export function evaluateLaw(
  articles: Article[],
  context: DFLContext,
  tps?: string,
): LawEvaluationResult {
  const results: EvaluationResult[] = [];
  const denied: EvaluationResult[] = [];
  const permitted: EvaluationResult[] = [];
  const obligations: EvaluationResult[] = [];

  for (const article of articles) {
    const result = evaluateArticle(article, context, tps);
    results.push(result);

    if (result.decision === "DENY") {
      denied.push(result);
    } else if (result.decision === "PERMIT") {
      permitted.push(result);
      if (article.article_type === "obligation") {
        obligations.push(result);
      }
    }
  }

  // Final decision logic:
  // - Any prohibition DENY → final DENY (prohibitions override)
  // - Otherwise, need at least one PERMIT from a right/system/constraint
  // - If no applicable articles → NOT_APPLICABLE
  let final_decision: EvaluationDecision;

  if (denied.length > 0) {
    final_decision = "DENY";
  } else if (permitted.length > 0) {
    final_decision = "PERMIT";
  } else {
    final_decision = "NOT_APPLICABLE";
  }

  return {
    final_decision,
    results,
    denied,
    permitted,
    obligations,
  };
}

function summarizeArticle(result: EvaluationResult): ExecutionArticleSummary {
  return {
    article_id: result.article_id,
    article_type: result.article_type,
    decision: result.decision,
    ...(result.reason ? { reason: result.reason } : {}),
  };
}

export function summarizeLawEvaluation(
  evaluation: LawEvaluationResult,
  options: ExecutionEvaluationOptions = {},
): ExecutionEvaluationResult {
  const denied = evaluation.denied.map(summarizeArticle);
  const permitted = evaluation.permitted.map(summarizeArticle);
  const required = evaluation.obligations.map(summarizeArticle);
  const applicable = evaluation.results
    .filter((result) => result.decision !== "NOT_APPLICABLE")
    .map(summarizeArticle);

  let decision: ExecutionDecision;
  let reason: string;
  let explanation: string;

  if (denied.length > 0) {
    decision = "deny";
    reason = "One or more law articles denied execution";
    explanation = denied
      .map((article) => `${article.article_id} (${article.article_type})`)
      .join(", ");
  } else if (required.length > 0) {
    decision = "conditional";
    reason = "Execution is conditionally permitted and carries obligations";
    explanation = required
      .map((article) => `${article.article_id} (${article.article_type})`)
      .join(", ");
  } else if (evaluation.final_decision === "PERMIT") {
    decision = "allow";
    reason = "Law evaluation permitted execution";
    explanation =
      permitted.length > 0
        ? permitted
            .map((article) => `${article.article_id} (${article.article_type})`)
            .join(", ")
        : "At least one applicable article permitted execution";
  } else {
    decision = options.notApplicableDecision ?? "conditional";
    reason = "No applicable law article produced a final permit or deny decision";
    explanation = "Law set was not applicable to the provided execution context";
  }

  return {
    decision,
    reason,
    explanation,
    final_decision: evaluation.final_decision,
    denied,
    permitted,
    required,
    applicable,
    raw: evaluation,
  };
}

export function evaluateLawForExecution(
  source: Law | Article[],
  context: DFLContext,
  tps?: string,
  options: ExecutionEvaluationOptions = {},
): ExecutionEvaluationResult {
  const articles = Array.isArray(source) ? source : source.articles;
  return summarizeLawEvaluation(evaluateLaw(articles, context, tps), options);
}
