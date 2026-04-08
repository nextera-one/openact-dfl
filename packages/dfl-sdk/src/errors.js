export class DflSdkError extends Error {
    code;
    path;
    constructor(code, message, path) {
        super(message);
        this.name = "DflSdkError";
        this.code = code;
        this.path = path;
    }
    toValidationError() {
        return {
            code: this.code,
            message: this.message,
            path: this.path
        };
    }
}
//# sourceMappingURL=errors.js.map