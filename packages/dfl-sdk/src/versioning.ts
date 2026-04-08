import type { VersionLineage } from "@nextera.one/openact-dfl-types";
import { DflSdkError } from "./errors.js";
import { validateSemver } from "./validator.js";

type SemverTuple = [major: number, minor: number, patch: number];

function parseSemver(version: string): SemverTuple {
  const validation = validateSemver(version);
  if (!validation.ok) {
    throw new DflSdkError("DFL_VERSION_INVALID", validation.errors[0]?.message ?? "Invalid version");
  }

  const [major, minor, patch] = version.split(".").map((v) => Number(v));
  return [major, minor, patch];
}

function toVersion([major, minor, patch]: SemverTuple): string {
  return `${major}.${minor}.${patch}`;
}

function bump(version: string, part: "major" | "minor" | "patch"): string {
  const [major, minor, patch] = parseSemver(version);

  if (part === "major") {
    return toVersion([major + 1, 0, 0]);
  }
  if (part === "minor") {
    return toVersion([major, minor + 1, 0]);
  }

  return toVersion([major, minor, patch + 1]);
}

export function bumpLawMajor(version: string): string {
  return bump(version, "major");
}

export function bumpLawMinor(version: string): string {
  return bump(version, "minor");
}

export function bumpLawPatch(version: string): string {
  return bump(version, "patch");
}

export function bumpArticleMajor(version: string): string {
  return bump(version, "major");
}

export function bumpArticleMinor(version: string): string {
  return bump(version, "minor");
}

export function bumpArticlePatch(version: string): string {
  return bump(version, "patch");
}

export function attachLineage(
  currentVersion: string,
  previousVersion?: string
): VersionLineage {
  if (!previousVersion) {
    return {};
  }

  return {
    previous_version_id: previousVersion,
    supersedes: previousVersion,
    replaced_by: currentVersion
  };
}

export interface VersionLineageGraph {
  nodes: string[];
  edges: Array<{ from: string; to: string }>;
}

export function generateVersionLineageGraph(versions: string[]): VersionLineageGraph {
  const ordered = [...versions].sort();
  const edges = ordered.slice(1).map((to, idx) => ({
    from: ordered[idx],
    to
  }));

  return {
    nodes: ordered,
    edges
  };
}
