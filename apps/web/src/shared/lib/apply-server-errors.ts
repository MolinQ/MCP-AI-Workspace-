import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { isApiError } from '../api/api-error';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  knownFields: readonly Path<T>[],
) {
  if (!isApiError(error)) {
    setError('root.server', { message: FALLBACK_MESSAGE });
    return;
  }

  const fieldErrors = error.fields.filter((field) =>
    knownFields.includes(field.path as Path<T>),
  );

  fieldErrors.forEach((field, index) => {
    setError(
      field.path as Path<T>,
      { type: 'server', message: field.message },
      { shouldFocus: index === 0 },
    );
  });

  if (fieldErrors.length === 0) {
    setError('root.server', { message: error.message });
  }
}
