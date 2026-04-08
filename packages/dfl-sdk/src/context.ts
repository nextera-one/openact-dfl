import type { ContextValue, DFLContext } from "@nextera.one/openact-dfl-types";
import { DflSdkError } from "./errors.js";

function encodePart(value: ContextValue): string {
  return encodeURIComponent(String(value));
}

function decodePart(value: string): string {
  return decodeURIComponent(value);
}

export function normalizeContext(context?: DFLContext): DFLContext {
  if (!context) {
    return {};
  }

  return Object.keys(context)
    .sort()
    .reduce<DFLContext>((acc, key) => {
      acc[key] = context[key];
      return acc;
    }, {});
}

export function buildContextFragment(context?: DFLContext): string {
  const normalized = normalizeContext(context);
  const keys = Object.keys(normalized);

  if (keys.length === 0) {
    return "";
  }

  const body = keys
    .map((key) => `${encodePart(key)}=${encodePart(normalized[key])}`)
    .join(";");

  return `#C:${body}`;
}

export function parseContextFragment(fragment?: string): DFLContext | undefined {
  if (!fragment || fragment.trim().length === 0) {
    return undefined;
  }

  const content = fragment.startsWith("#C:") ? fragment.slice(3) : fragment;
  if (!content) {
    return {};
  }

  const context: DFLContext = {};
  const pairs = content.split(";").filter(Boolean);

  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx <= 0) {
      throw new DflSdkError("DFL_CONTEXT_INVALID", `Invalid context pair: ${pair}`);
    }

    const key = decodePart(pair.slice(0, idx));
    const value = decodePart(pair.slice(idx + 1));

    if (!key) {
      throw new DflSdkError("DFL_CONTEXT_INVALID", "Context key cannot be empty");
    }

    context[key] = value;
  }

  return context;
}
