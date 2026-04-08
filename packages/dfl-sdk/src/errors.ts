import type { DflErrorCode, ValidationError } from "@nextera.one/openact-dfl-types";

export class DflSdkError extends Error {
  readonly code: DflErrorCode;
  readonly path?: string;

  constructor(code: DflErrorCode, message: string, path?: string) {
    super(message);
    this.name = "DflSdkError";
    this.code = code;
    this.path = path;
  }

  toValidationError(): ValidationError {
    return {
      code: this.code,
      message: this.message,
      path: this.path
    };
  }
}
