import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** P3.4 / PRD: Pipeline records commitments and external disbursements; it never moves money in the MVP. */
const PAYMENT =
  /stripe|paypal|monime|flutterwave|paystack|mpesa|wise\.com|adyen|braintree|square(up)?\.com|payment[-_ ]?(intent|gateway|adapter|provider)/i;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

describe('no payment code path', () => {
  it('the integrations package has no payment adapter', () => {
    const hits = files(join(__dirname)).filter(
      (f) => PAYMENT.test(f) || PAYMENT.test(readFileSync(f, 'utf8')),
    );
    expect(hits).toEqual([]);
  });

  it('no dependency is a payment SDK', () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies ?? {}).filter((d) => PAYMENT.test(d))).toEqual([]);
  });
});
