import type { DflErrorCode, ValidationError } from "@nextera.one/openact-dfl-types";
export declare class DflSdkError extends Error {
    readonly code: DflErrorCode;
    readonly path?: string;
    constructor(code: DflErrorCode, message: string, path?: string);
    toValidationError(): ValidationError;
}
