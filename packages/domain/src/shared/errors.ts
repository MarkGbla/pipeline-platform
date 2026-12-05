import type { ErrorKind } from '@pipeline/contracts';

const BRAND = Symbol.for('pipeline.DomainError');

export class DomainError extends Error {
  readonly [BRAND] = true;
  /**
   * Bundlers can load this module more than once (e.g. separate Next.js route chunks), which breaks a plain
   * `instanceof DomainError`. Match on a global brand instead; subclasses keep normal prototype checks.
   */
  static [Symbol.hasInstance](v: unknown): boolean {
    if (this !== DomainError) return Function.prototype[Symbol.hasInstance].call(this, v);
    return typeof v === 'object' && v !== null && (v as Record<symbol, unknown>)[BRAND] === true;
  }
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
