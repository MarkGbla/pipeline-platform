import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { add, allocate, format, money, sum } from './money';

const amount = fc.bigInt({ min: 0n, max: 10n ** 15n });
const weights = fc
  .array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 20 })
  .filter((w) => w.some((x) => x > 0));

describe('Money', () => {
  it('allocations always sum exactly to the total and are never negative', () => {
    fc.assert(
      fc.property(amount, weights, (a, w) => {
        const parts = allocate(money(a, 'USD'), w);
        expect(sum(parts, 'USD').amountMinor).toBe(a);
        expect(parts.every((p) => p.amountMinor >= 0n)).toBe(true);
        // zero weight → zero share
        w.forEach((x, i) => x === 0 && expect(parts[i]!.amountMinor).toBe(0n));
      }),
    );
  });

  it('each part is within one minor unit of its exact share', () => {
    fc.assert(
      fc.property(amount, weights, (a, w) => {
        const W = BigInt(w.reduce((x, y) => x + y, 0));
        allocate(money(a, 'JPY'), w).forEach((p, i) => {
          const floor = (a * BigInt(w[i]!)) / W;
          expect(p.amountMinor - floor >= 0n && p.amountMinor - floor <= 1n).toBe(true);
        });
      }),
    );
  });

  it('addition is commutative and refuses mixed currencies and unknown codes', () => {
    fc.assert(
      fc.property(amount, amount, (a, b) => {
        expect(add(money(a, 'SLE'), money(b, 'SLE'))).toEqual(add(money(b, 'SLE'), money(a, 'SLE')));
      }),
    );
    expect(() => add(money(1, 'USD'), money(1, 'SLE'))).toThrow(
      expect.objectContaining({ code: 'money.currency_mismatch' }),
    );
    expect(() => money(1, 'XXX')).toThrow(expect.objectContaining({ code: 'money.unknown_currency' }));
  });

  it('splits 100 into thirds as 34/33/33 and formats by exponent', () => {
    expect(allocate(money(100, 'USD'), [1, 1, 1]).map((m) => m.amountMinor)).toEqual([34n, 33n, 33n]);
    expect(format(money(123450, 'SLE'))).toBe('1234.50 SLE');
    expect(format(money(5, 'USD'))).toBe('0.05 USD');
    expect(format(money(5000, 'JPY'))).toBe('5000 JPY');
  });
});
