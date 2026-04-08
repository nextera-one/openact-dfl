import type { DFLCoordinate } from "@nextera.one/openact-dfl-types";
import { DFL_COORDINATE_PREFIX } from "@nextera.one/openact-dfl-types";
import { buildContextFragment } from "./context.js";
import { DflSdkError } from "./errors.js";

export interface SerializeOptions {
  readable?: boolean;
}

function encodePart(value: string): string {
  return encodeURIComponent(value);
}

export function serializeCoordinate(
  coordinate: DFLCoordinate,
  options: SerializeOptions = {}
): string {
  const { law_id, law_version, article_id, article_version, tps, context } = coordinate;

  if (!law_id || !law_version) {
    throw new DflSdkError(
      "DFL_COORDINATE_INVALID",
      "Coordinate requires law_id and law_version"
    );
  }

  if ((article_id && !article_version) || (!article_id && article_version)) {
    throw new DflSdkError(
      "DFL_COORDINATE_INVALID",
      "Article coordinate requires both article_id and article_version"
    );
  }

  const parts = [`L:${encodePart(law_id)}`, `LV:${encodePart(law_version)}`];

  if (article_id && article_version) {
    parts.push(`A:${encodePart(article_id)}`);
    parts.push(`AV:${encodePart(article_version)}`);
  }

  const base = `${DFL_COORDINATE_PREFIX}${parts.join(";")}`;
  const tpsPart = tps ? `@T:${encodePart(tps)}` : "";
  const ctxPart = buildContextFragment(context);
  const canonical = `${base}${tpsPart}${ctxPart}`;

  if (!options.readable) {
    return canonical;
  }

  const readableLines = [
    "dfl://",
    `  L:${law_id};`,
    `  LV:${law_version}${article_id ? ";" : ""}`
  ];

  if (article_id && article_version) {
    readableLines.push(`  A:${article_id};`);
    readableLines.push(`  AV:${article_version}`);
  }

  if (tps) {
    readableLines.push(`@T:${tps}`);
  }

  if (ctxPart) {
    readableLines.push(ctxPart);
  }

  return `${readableLines.join("\n")}\n\n# canonical\n${canonical}`;
}
