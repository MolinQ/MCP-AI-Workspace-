import { ErrorCode, type FieldError } from '@mcp-ai/shared';

export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldError[];

  constructor(
    status: number,
    code: string,
    message: string,
    fields: FieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isNetworkError() {
    return this.code === NETWORK_ERROR_CODE;
  }

  get isClientError() {
    return this.status >= 400 && this.status < 500;
  }

  static network() {
    return new ApiError(
      0,
      NETWORK_ERROR_CODE,
      'Unable to reach the server. Check your connection and try again.',
    );
  }

  static unexpected(status: number) {
    return new ApiError(
      status,
      ErrorCode.Internal,
      'Unexpected server response. Please try again.',
    );
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
