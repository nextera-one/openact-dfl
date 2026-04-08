import { DflSdkError } from "./errors.js";
import { validateSemver } from "./validator.js";
function parseSemver(version) {
    const validation = validateSemver(version);
    if (!validation.ok) {
        throw new DflSdkError("DFL_VERSION_INVALID", validation.errors[0]?.message ?? "Invalid version");
    }
    const [major, minor, patch] = version.split(".").map((v) => Number(v));
    return [major, minor, patch];
}
function toVersion([major, minor, patch]) {
    return `${major}.${minor}.${patch}`;
}
function bump(version, part) {
    const [major, minor, patch] = parseSemver(version);
    if (part === "major") {
        return toVersion([major + 1, 0, 0]);
    }
    if (part === "minor") {
        return toVersion([major, minor + 1, 0]);
    }
    return toVersion([major, minor, patch + 1]);
}
export function bumpLawMajor(version) {
    return bump(version, "major");
}
export function bumpLawMinor(version) {
    return bump(version, "minor");
}
export function bumpLawPatch(version) {
    return bump(version, "patch");
}
export function bumpArticleMajor(version) {
    return bump(version, "major");
}
export function bumpArticleMinor(version) {
    return bump(version, "minor");
}
export function bumpArticlePatch(version) {
    return bump(version, "patch");
}
export function attachLineage(currentVersion, previousVersion) {
    if (!previousVersion) {
        return {};
    }
    return {
        previous_version_id: previousVersion,
        supersedes: previousVersion,
        replaced_by: currentVersion
    };
}
export function generateVersionLineageGraph(versions) {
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
//# sourceMappingURL=versioning.js.map