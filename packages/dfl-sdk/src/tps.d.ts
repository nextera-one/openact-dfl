import type { LifecycleFields } from "@nextera.one/openact-dfl-types";
export declare function isValidTps(value: string): boolean;
export declare function compareTps(a: string, b: string): number;
export declare function isEffectiveAt(entity: LifecycleFields, tps: string): boolean;
export declare function isActiveAt(entity: LifecycleFields, tps: string): boolean;
export declare function resolveVersionAt<T extends LifecycleFields & {
    version: string;
}>(versions: T[], tps: string): T | undefined;
