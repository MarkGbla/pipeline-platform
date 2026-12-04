/** Stable error codes. Entry points map these to HTTP statuses; clients rely on the codes, not messages. */
export const ERROR_KINDS = {
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  UNAUTHENTICATED: 401,
  CONFLICT: 409,
  VALIDATION: 422,
  RATE_LIMITED: 429,
  PRECONDITION_FAILED: 412,
  INTERNAL: 500,
} as const;
export type ErrorKind = keyof typeof ERROR_KINDS;

export type ErrorBody = { error: { code: string; message: string; details?: unknown } };
