import { DflSdkError } from "./errors.js";
function encodePart(value) {
    return encodeURIComponent(String(value));
}
function decodePart(value) {
    return decodeURIComponent(value);
}
export function normalizeContext(context) {
    if (!context) {
        return {};
    }
    return Object.keys(context)
        .sort()
        .reduce((acc, key) => {
        acc[key] = context[key];
        return acc;
    }, {});
}
export function buildContextFragment(context) {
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
export function parseContextFragment(fragment) {
    if (!fragment || fragment.trim().length === 0) {
        return undefined;
    }
    const content = fragment.startsWith("#C:") ? fragment.slice(3) : fragment;
    if (!content) {
        return {};
    }
    const context = {};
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
//# sourceMappingURL=context.js.map