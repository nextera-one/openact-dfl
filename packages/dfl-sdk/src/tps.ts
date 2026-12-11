import { createRequire } from "node:module";
import type { LifecycleFields } from "@nextera.one/openact-dfl-types";

type TpsParts = { y: number; M: number; W: number; D: number; H: number; m: number };
type Components = Record<string, unknown>;
type CurrentTPS = {
  parse(value: string): Components | null;
  toDate(value: string): Date | null;
  fromDate(value: Date, calendar: string): string;
};

// The old DFL dialect has no declared mapping to current TPS/UTC instants.
const TPS_RE = /^TPS\.y\d+\.M\d{2}\.W\d{2}\.D\d{1,2}\.H\d{2}\.m\d{2}$/;
const require = createRequire(import.meta.url);
const currentTPS = (() => {
  try {
    const candidate = (require("@nextera.one/tps-standard") as { TPS?: CurrentTPS }).TPS;
    return candidate && [candidate.parse, candidate.toDate, candidate.fromDate].every(fn => typeof fn === "function")
      ? candidate : undefined;
  } catch {
    return undefined;
  }
})();

const DESC = /^T:(?<calendar>greg|tps|per|hij|jul|holo|chin)\.m(?<millennium>\d+)\.c(?<century>\d+)\.y(?<year>\d+)\.m(?<month>\d+)(?:\.w(?<week>\d+))?\.d(?<day>\d+)\.h(?<hour>\d+)\.m(?<minute>\d+)\.s(?<second>\d+)\.m(?<millisecond>\d+)$/;
const ASC = /^T:(?<calendar>greg|tps|per|hij|jul|holo|chin)\.m(?<millisecond>\d+)\.s(?<second>\d+)\.m(?<minute>\d+)\.h(?<hour>\d+)\.d(?<day>\d+)(?:\.w(?<week>\d+))?\.m(?<month>\d+)\.y(?<year>\d+)\.c(?<century>\d+)\.m(?<millennium>\d+)$/;
const INDEXED = /^T:tps\.i(0|[1-9]\d*)(?:\.(\d{1,18}))?$/;
const UNIX = /^T:unix\.s(-?\d+)$/;
const hierarchyKeys = ["millennium", "century", "year", "month", "day", "hour", "minute", "second", "millisecond"];

function localParseTps(value: string): TpsParts {
  if (!TPS_RE.test(value)) throw new Error(`Invalid legacy TPS value: ${value}`);
  const parts = value.split(".");
  return { y: Number(parts[1]?.slice(1)), M: Number(parts[2]?.slice(1)), W: Number(parts[3]?.slice(1)),
    D: Number(parts[4]?.slice(1)), H: Number(parts[5]?.slice(1)), m: Number(parts[6]?.slice(1)) };
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function sameFields(left: Components, right: Components, keys: string[]): boolean {
  return keys.every(key => typeof left[key] === "number" && Number.isSafeInteger(left[key]) && left[key] === right[key]);
}

/** A deliberately bounded, millisecond-precision subset of public TPS0.8.0. */
function currentInstant(value: string): number | undefined {
  if (!currentTPS || value.length > 512) return undefined;
  // Only an absent/unknown location wrapper is accepted. Other layers are not
  // silently discarded when this API is used for lifecycle time comparisons.
  const time = value.startsWith("tps://")
    ? /^tps:\/\/(?:unknown|L:unknown|-|L:-)@(T:.+)$/.exec(value)?.[1] : value;
  if (!time) return undefined;

  try {
    const match = DESC.exec(time) ?? ASC.exec(time);
    const indexed = INDEXED.exec(time);
    const unix = UNIX.exec(time);
    let supplied: Record<string, number> | undefined;
    let calendar: string;
    if (match?.groups) {
      calendar = match.groups.calendar!;
      supplied = Object.fromEntries(hierarchyKeys.map(key => [key, Number(match.groups![key])]));
      if (match.groups.week !== undefined) supplied.week = Number(match.groups.week);
      if (!inRange(supplied.millennium!, 1, Number.MAX_SAFE_INTEGER) || !inRange(supplied.century!, 1, 10) ||
          !inRange(supplied.year!, 0, 99) || !inRange(supplied.month!, 1, 12) || !inRange(supplied.day!, 1, calendar === "tps" ? 28 : 31) ||
          !inRange(supplied.hour!, 0, 23) || !inRange(supplied.minute!, 0, 59) || !inRange(supplied.second!, 0, 59) ||
          !inRange(supplied.millisecond!, 0, 999)) return undefined;
      if (supplied.week !== undefined && (calendar !== "tps" || supplied.week !== Math.ceil(supplied.day! / 7))) return undefined;
    } else if (indexed) {
      calendar = "tps";
      if (!Number.isSafeInteger(Number(indexed[1])) || indexed[2]?.endsWith("0")) return undefined;
    } else if (unix) {
      calendar = "unix";
      if (!Number.isSafeInteger(Number(unix[1]))) return undefined;
    } else {
      return undefined;
    }

    const parsed = currentTPS.parse(time);
    if (!parsed || parsed.calendar !== calendar) return undefined;
    if (supplied && !sameFields(supplied, parsed, Object.keys(supplied))) return undefined;
    const date = currentTPS.toDate(time);
    const instant = date?.getTime();
    if (!date || instant === undefined || !Number.isSafeInteger(instant)) return undefined;
    const roundTrip = currentTPS.parse(currentTPS.fromDate(date, calendar));
    if (!roundTrip || roundTrip.calendar !== calendar) return undefined;
    if (supplied && !sameFields(supplied, roundTrip, Object.keys(supplied))) return undefined;
    if (indexed && !sameFields(parsed, roundTrip, [...hierarchyKeys, "week", "dayIndex", "subDayMilliseconds"])) return undefined;
    if (unix && (parsed.unixSeconds !== Number(unix[1]) || roundTrip.unixSeconds !== Number(unix[1]) || instant !== Number(unix[1]) * 1000)) return undefined;
    return instant;
  } catch {
    return undefined;
  }
}

export function isValidTps(value: string): boolean {
  return typeof value === "string" && (TPS_RE.test(value) || currentInstant(value) !== undefined);
}

function comparePart(a: number, b: number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareTps(a: string, b: string): number {
  if (typeof a !== "string" || typeof b !== "string") throw new Error("TPS comparisons require strings");
  const legacyA = TPS_RE.test(a), legacyB = TPS_RE.test(b);
  if (legacyA !== legacyB) throw new Error("Cannot compare legacy TPS.y references with current TPS instants; no epoch mapping is defined");
  if (legacyA) {
    const left = localParseTps(a), right = localParseTps(b);
    for (const field of ["y", "M", "W", "D", "H", "m"] as const) {
      const result = comparePart(left[field], right[field]);
      if (result !== 0) return result;
    }
    return 0;
  }
  if (!currentTPS) throw new Error("Current TPS comparisons require the optional @nextera.one/tps-standard@0.8.0 dependency");
  const left = currentInstant(a), right = currentInstant(b);
  if (left === undefined || right === undefined) throw new Error("Invalid or unsupported current TPS instant");
  return comparePart(left, right);
}

export function isEffectiveAt(entity: LifecycleFields, tps: string): boolean {
  if (!entity.effective_tps) {
    return compareTps(entity.created_tps, tps) <= 0;
  }

  return compareTps(entity.effective_tps, tps) <= 0;
}

export function isActiveAt(entity: LifecycleFields, tps: string): boolean {
  if (!isEffectiveAt(entity, tps)) {
    return false;
  }

  if (entity.retired_tps && compareTps(entity.retired_tps, tps) <= 0) {
    return false;
  }

  return entity.status !== "retired";
}

export function resolveVersionAt<T extends LifecycleFields & { version: string }>(
  versions: T[],
  tps: string
): T | undefined {
  return versions
    .filter((v) => isEffectiveAt(v, tps))
    .sort((a, b) => compareTps(a.effective_tps ?? a.created_tps, b.effective_tps ?? b.created_tps))
    .at(-1);
}
