import { ErrorCode, type FieldError } from '@mcp-ai/shared';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly fields?: FieldError[];

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    fields?: FieldError[],
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.fields = fields;
  }

  static badRequest(message: string, fields?: FieldError[]) {
    return new AppError(400, ErrorCode.BadRequest, message, fields);
  }

  static unauthorized(
    message = 'Authentication required',
    code: ErrorCode = ErrorCode.Unauthorized,
  ) {
    return new AppError(401, code, message);
  }

  static forbidden(message = 'Access denied') {
    return new AppError(403, ErrorCode.Forbidden, message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, ErrorCode.NotFound, message);
  }

  static conflict(message: string, fields?: FieldError[]) {
    return new AppError(409, ErrorCode.Conflict, message, fields);
  }
}
