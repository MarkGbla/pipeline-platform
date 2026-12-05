import { describe, expect, it } from 'vitest';
import { DomainError, NotFoundError } from './errors';

describe('DomainError instanceof', () => {
  it('matches errors from another copy of the module by brand', () => {
    const foreign = Object.assign(new Error('x'), {
      [Symbol.for('pipeline.DomainError')]: true,
      kind: 'NOT_FOUND',
      code: 'x',
    });
    expect(foreign instanceof DomainError).toBe(true);
    expect(new Error('plain') instanceof DomainError).toBe(false);
    expect(new NotFoundError('a') instanceof DomainError).toBe(true);
    expect(new DomainError('CONFLICT', 'c') instanceof NotFoundError).toBe(false);
  });
});
