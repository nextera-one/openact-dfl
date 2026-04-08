import { createRequire } from "node:module";
const TPS_RE = /^TPS\.y\d+\.M\d{2}\.W\d{2}\.D\d{1,2}\.H\d{2}\.m\d{2}$/;
const require = createRequire(import.meta.url);
const tpsStandard = (() => {
    try {
        return require("@nextera.one/tps-standard");
    }
    catch {
        return {};
    }
})();
function pickFunction(moduleRef, names) {
    const ref = moduleRef;
    for (const name of names) {
        const fn = ref[name];
        if (typeof fn === "function") {
            return fn;
        }
    }
    return undefined;
}
function localParseTps(value) {
    if (!TPS_RE.test(value)) {
        throw new Error(`Invalid TPS value: ${value}`);
    }
    const parts = value.split(".");
    return {
        y: Number(parts[1]?.slice(1)),
        M: Number(parts[2]?.slice(1)),
        W: Number(parts[3]?.slice(1)),
        D: Number(parts[4]?.slice(1)),
        H: Number(parts[5]?.slice(1)),
        m: Number(parts[6]?.slice(1))
    };
}
function normalizeExternalValidationResult(value) {
    if (typeof value === "boolean") {
        return value;
    }
    if (value && typeof value === "object") {
        const ref = value;
        if (typeof ref.ok === "boolean") {
            return ref.ok;
        }
        if (typeof ref.valid === "boolean") {
            return ref.valid;
        }
        if (typeof ref.isValid === "boolean") {
            return ref.isValid;
        }
    }
    return undefined;
}
function externalValidateTps(value) {
    const fn = pickFunction(tpsStandard, [
        "validateTps",
        "validateTPS",
        "isValidTps",
        "isValidTPS",
        "validate"
    ]);
    if (!fn) {
        return undefined;
    }
    try {
        return normalizeExternalValidationResult(fn(value));
    }
    catch {
        return undefined;
    }
}
function externalCompareTps(a, b) {
    const fn = pickFunction(tpsStandard, ["compareTps", "compareTPS", "compare"]);
    if (!fn) {
        return undefined;
    }
    try {
        const out = fn(a, b);
        return typeof out === "number" ? out : undefined;
    }
    catch {
        return undefined;
    }
}
export function isValidTps(value) {
    const externalResult = externalValidateTps(value);
    if (typeof externalResult === "boolean") {
        return externalResult;
    }
    return TPS_RE.test(value);
}
function comparePart(a, b) {
    if (a < b) {
        return -1;
    }
    if (a > b) {
        return 1;
    }
    return 0;
}
export function compareTps(a, b) {
    const externalResult = externalCompareTps(a, b);
    if (typeof externalResult === "number") {
        return externalResult;
    }
    const left = localParseTps(a);
    const right = localParseTps(b);
    const fields = ["y", "M", "W", "D", "H", "m"];
    for (const field of fields) {
        const cmp = comparePart(left[field], right[field]);
        if (cmp !== 0) {
            return cmp;
        }
    }
    return 0;
}
export function isEffectiveAt(entity, tps) {
    if (!entity.effective_tps) {
        return compareTps(entity.created_tps, tps) <= 0;
    }
    return compareTps(entity.effective_tps, tps) <= 0;
}
export function isActiveAt(entity, tps) {
    if (!isEffectiveAt(entity, tps)) {
        return false;
    }
    if (entity.retired_tps && compareTps(entity.retired_tps, tps) <= 0) {
        return false;
    }
    return entity.status !== "retired";
}
export function resolveVersionAt(versions, tps) {
    return versions
        .filter((v) => isEffectiveAt(v, tps))
        .sort((a, b) => compareTps(a.effective_tps ?? a.created_tps, b.effective_tps ?? b.created_tps))
        .at(-1);
}
//# sourceMappingURL=tps.js.map