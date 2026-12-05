import { ValidationError } from './errors';
import { CURRENCIES, isCurrency, type Currency } from '@pipeline/contracts';

export { CURRENCIES, isCurrency, type Currency };

/** Money is an integer count of minor units (cents) plus a currency. Never a float. */
export type Money = Readonly<{ amountMinor: bigint; currency: Currency }>;

export function money(amountMinor: bigint | number | string, currency: string): Money {
  if (!isCurrency(currency)) throw new ValidationError('money.unknown_currency', { currency });
  const n = typeof amountMinor === 'bigint' ? amountMinor : BigInt(amountMinor);
  return Object.freeze({ amountMinor: n, currency });
}

const same = (a: Money, b: Money) => {
  if (a.currency !== b.currency)
    throw new ValidationError('money.currency_mismatch', { a: a.currency, b: b.currency });
};
export const add = (a: Money, b: Money): Money => (
  same(a, b),
  money(a.amountMinor + b.amountMinor, a.currency)
);
export const subtract = (a: Money, b: Money): Money => (
  same(a, b),
  money(a.amountMinor - b.amountMinor, a.currency)
);
export const equals = (a: Money, b: Money) => a.currency === b.currency && a.amountMinor === b.amountMinor;
export function sum(items: readonly Money[], currency: Currency): Money {
  return items.reduce((acc, m) => add(acc, m), money(0n, currency));
}

/**
 * Split a total by integer weights. Every part is floor(total × w / Σw); the remainder goes one minor unit
 * at a time to the parts with the largest fractional share (ties: earlier part first), so parts always sum to the total.
 */
export function allocate(total: Money, weights: readonly number[]): Money[] {
  if (!weights.length || weights.some((w) => !Number.isInteger(w) || w < 0))
    throw new ValidationError('money.bad_weights');
  const ws = weights.map(BigInt);
  const W = ws.reduce((a, b) => a + b, 0n);
  if (W === 0n) throw new ValidationError('money.bad_weights');
  if (total.amountMinor < 0n) throw new ValidationError('money.negative_total');
  const parts = ws.map((w) => (total.amountMinor * w) / W);
  const rems = ws.map((w, i) => ({ i, r: (total.amountMinor * w) % W }));
  let left = total.amountMinor - parts.reduce((a, b) => a + b, 0n);
  rems.sort((a, b) => (b.r > a.r ? 1 : b.r < a.r ? -1 : a.i - b.i));
  for (let k = 0; left > 0n; k++, left--) parts[rems[k % rems.length]!.i]! += 1n;
  return parts.map((p) => money(p, total.currency));
}

/** "1234.50 USD" for logs and plain-text emails; the UI formats with Intl. */
export function format(m: Money): string {
  const exp = CURRENCIES[m.currency];
  const neg = m.amountMinor < 0n;
  const abs = (neg ? -m.amountMinor : m.amountMinor).toString().padStart(exp + 1, '0');
  const whole = exp ? abs.slice(0, -exp) : abs;
  return `${neg ? '-' : ''}${whole}${exp ? `.${abs.slice(-exp)}` : ''} ${m.currency}`;
}
