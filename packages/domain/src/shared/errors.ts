import type { ErrorKind } from '@pipeline/contracts';

export class DomainError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly code: string,
    message = code,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
export class NotFoundError extends DomainError {
  constructor(code: string, message?: string) {
    super('NOT_FOUND', code, message);
  }
}
export class ForbiddenError extends DomainError {
  constructor(code: string, message?: string) {
    super('FORBIDDEN', code, message);
  }
}
export class UnauthenticatedError extends DomainError {
  constructor(code = 'auth.required', message?: string) {
    super('UNAUTHENTICATED', code, message);
  }
}
export class ConflictError extends DomainError {
  constructor(code: string, message?: string) {
    super('CONFLICT', code, message);
  }
}
export class ValidationError extends DomainError {
  constructor(code: string, details?: unknown, message?: string) {
    super('VALIDATION', code, message, details);
  }
}
export class RateLimitedError extends DomainError {
  constructor(code: string, message?: string) {
    super('RATE_LIMITED', code, message);
  }
}
export class PreconditionFailedError extends DomainError {
  constructor(code: string, message?: string) {
    super('PRECONDITION_FAILED', code, message);
  }
}
