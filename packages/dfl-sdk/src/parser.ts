import type { ParseResult, ParsedCoordinate } from "@nextera.one/openact-dfl-types";
import { DFL_COORDINATE_PREFIX } from "@nextera.one/openact-dfl-types";
import { parseContextFragment } from "./context.js";
import { DflSdkError } from "./errors.js";
import { serializeCoordinate } from "./serializer.js";

function decodePart(value: string): string {
  return decodeURIComponent(value);
}

function parseEntityPart(part: string): {
  law_id: string;
  law_version: string;
  article_id?: string;
  article_version?: string;
} {
  const segments = part.split(";").filter(Boolean);
  const allowedKeys = ["L", "LV", "A", "AV"];

  if (segments.length < 2 || segments.length > 4) {
    throw new DflSdkError(
      "DFL_COORDINATE_INVALID",
      "Coordinate must contain L/LV and optional A/AV segments"
    );
  }

  const map = new Map<string, string>();
  for (const segment of segments) {
    const idx = segment.indexOf(":");
    if (idx <= 0) {
      throw new DflSdkError(
        "DFL_COORDINATE_INVALID",
        `Invalid coordinate segment: ${segment}`
      );
    }
    const key = segment.slice(0, idx);
    const value = segment.slice(idx + 1);
    if (!allowedKeys.includes(key)) {
      throw new DflSdkError(
        "DFL_COORDINATE_INVALID",
        `Unknown coordinate segment: ${key}`
      );
    }
    if (map.has(key)) {
      throw new DflSdkError(
        "DFL_COORDINATE_INVALID",
        `Duplicate coordinate segment: ${key}`
      );
    }
    if (!value) {
      throw new DflSdkError(
        "DFL_COORDINATE_INVALID",
        `Coordinate segment ${key} cannot be empty`
      );
    }
    map.set(key, decodePart(value));
  }

  if (!segments[0].startsWith("L:")) {
    throw new DflSdkError("DFL_COORDINATE_INVALID", "First segment must be L");
  }
  if (!segments[1].startsWith("LV:")) {
    throw new DflSdkError("DFL_COORDINATE_INVALID", "Second segment must be LV");
  }

  const hasArticle = map.has("A") || map.has("AV");
  if (hasArticle) {
    if (segments.length !== 4) {
      throw new DflSdkError(
        "DFL_COORDINATE_INVALID",
        "Article coordinate must include both A and AV"
      );
    }
    if (!segments[2].startsWith("A:") || !segments[3].startsWith("AV:")) {
      throw new DflSdkError(
        "DFL_COORDINATE_INVALID",
        "Article segments must be ordered as A then AV"
      );
    }
  }

  const law_id = map.get("L");
  const law_version = map.get("LV");
  const article_id = map.get("A");
  const article_version = map.get("AV");

  if (!law_id || !law_version) {
    throw new DflSdkError("DFL_COORDINATE_INVALID", "L and LV are required");
  }

  return {
    law_id,
    law_version,
    article_id,
    article_version
  };
}

export function parseCoordinate(coordinate: string): ParsedCoordinate {
  if (!coordinate.startsWith(DFL_COORDINATE_PREFIX)) {
    throw new DflSdkError(
      "DFL_COORDINATE_INVALID",
      `Coordinate must start with ${DFL_COORDINATE_PREFIX}`
    );
  }

  const withoutPrefix = coordinate.slice(DFL_COORDINATE_PREFIX.length);

  const ctxIndex = withoutPrefix.indexOf("#C:");
  const beforeCtx = ctxIndex >= 0 ? withoutPrefix.slice(0, ctxIndex) : withoutPrefix;
  const ctxPart = ctxIndex >= 0 ? withoutPrefix.slice(ctxIndex) : undefined;

  const tpsIndex = beforeCtx.indexOf("@T:");
  const entityPart = tpsIndex >= 0 ? beforeCtx.slice(0, tpsIndex) : beforeCtx;
  const tpsPart = tpsIndex >= 0 ? beforeCtx.slice(tpsIndex + 3) : undefined;

  if (entityPart.length === 0) {
    throw new DflSdkError("DFL_COORDINATE_INVALID", "Missing coordinate body");
  }

  const parsedEntity = parseEntityPart(entityPart);
  if (tpsIndex >= 0 && !tpsPart) {
    throw new DflSdkError("DFL_COORDINATE_INVALID", "TPS segment cannot be empty");
  }

  const parsedTps = tpsPart ? decodePart(tpsPart) : undefined;
  const parsedContext = parseContextFragment(ctxPart);

  const parsed: ParsedCoordinate = {
    ...parsedEntity,
    tps: parsedTps,
    context: parsedContext,
    is_law_only: !parsedEntity.article_id,
    is_article_ref: Boolean(parsedEntity.article_id),
    canonical_string: ""
  };

  parsed.canonical_string = serializeCoordinate(parsed);
  return parsed;
}

export function parseCoordinateSafe(coordinate: string): ParseResult {
  try {
    return {
      ok: true,
      value: parseCoordinate(coordinate),
      errors: []
    };
  } catch (error) {
    if (error instanceof DflSdkError) {
      return {
        ok: false,
        errors: [error.toValidationError()]
      };
    }

    return {
      ok: false,
      errors: [
        {
          code: "DFL_COORDINATE_INVALID",
          message: error instanceof Error ? error.message : "Unknown parse error"
        }
      ]
    };
  }
}
