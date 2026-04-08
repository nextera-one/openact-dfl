import type { DFLCoordinate } from "@nextera.one/openact-dfl-types";
export interface SerializeOptions {
    readable?: boolean;
}
export declare function serializeCoordinate(coordinate: DFLCoordinate, options?: SerializeOptions): string;
