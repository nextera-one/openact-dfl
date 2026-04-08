import type { DFLContext } from "@nextera.one/openact-dfl-types";
export declare function normalizeContext(context?: DFLContext): DFLContext;
export declare function buildContextFragment(context?: DFLContext): string;
export declare function parseContextFragment(fragment?: string): DFLContext | undefined;
