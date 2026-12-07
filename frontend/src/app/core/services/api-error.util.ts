import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorResponse } from '../models/hr.models';

export interface ParsedApiError {
  message: string;
  fieldErrors: Record<string, string>;
}

const defaultMessage = 'Something went wrong. Please try again.';
const statusMessages: Partial<Record<number, string>> = {
  0: 'Could not reach the server. Check your connection and try again.',
  400: 'Some of the information is invalid. Review it and try again.',
  404: 'The requested record could not be found.',
  409: 'This request conflicts with an existing record.',
  500: 'The server could not complete the request. Please try again.',
};

export function parseApiError(error: unknown): ParsedApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { message: defaultMessage, fieldErrors: {} };
  }

  const body: unknown = error.error;
  const payload =
    typeof body === 'object' && body !== null
      ? (body as Partial<Record<keyof ApiErrorResponse, unknown>>)
      : undefined;
  const serverMessage = typeof payload?.message === 'string' ? payload.message.trim() : '';
  const fields = payload?.fieldErrors;
  const fieldErrors =
    typeof fields === 'object' && fields !== null && !Array.isArray(fields)
      ? Object.fromEntries(
          Object.entries(fields).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          ),
        )
      : {};

  const message = error.status === 0 ? statusMessages[0] : serverMessage;
  return {
    message: message || statusMessages[error.status] || defaultMessage,
    fieldErrors,
  };
}
