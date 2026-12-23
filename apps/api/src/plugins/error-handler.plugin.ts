import fp from 'fastify-plugin';
import type { FastifyError } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { ErrorCode, type ApiErrorBody } from '@mcp-ai/shared';
import { AppError } from '../common/errors/app-error.js';

function toBody(
  code: string,
  message: string,
  fields?: ApiErrorBody['error']['fields'],
): ApiErrorBody {
  return { error: { code, message, ...(fields ? { fields } : {}) } };
}

export const errorHandlerPlugin = fp(
  async (app) => {
    app.setErrorHandler<FastifyError | AppError>((error, request, reply) => {
      if (error instanceof AppError) {
        return reply
          .status(error.statusCode)
          .send(toBody(error.code, error.message, error.fields));
      }

      if (hasZodFastifySchemaValidationErrors(error)) {
        const fields = error.validation.map((issue) => ({
          path: issue.instancePath.replace(/^\//, '').replaceAll('/', '.'),
          message: issue.message ?? 'Invalid value',
        }));
        return reply
          .status(400)
          .send(toBody(ErrorCode.ValidationFailed, 'Validation failed', fields));
      }

      const statusCode = error.statusCode ?? 500;
      if (statusCode < 500) {
        return reply
          .status(statusCode)
          .send(toBody(ErrorCode.BadRequest, error.message));
      }

      request.log.error(error);
      return reply
        .status(500)
        .send(toBody(ErrorCode.Internal, 'Something went wrong on our side'));
    });

    app.setNotFoundHandler((request, reply) => {
      reply
        .status(404)
        .send(
          toBody(
            ErrorCode.NotFound,
            `Route ${request.method} ${request.url} not found`,
          ),
        );
    });
  },
  { name: 'error-handler' },
);
