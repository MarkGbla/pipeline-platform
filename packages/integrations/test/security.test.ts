import { describe, expect, it } from 'vitest';
import { createSecretBox, createTotp, hotp, tokens } from '../src/security';

describe('security adapters', () => {
  it('matches the RFC 4226 HOTP test vectors', () => {
    const secret = Buffer.from('12345678901234567890');
    expect([0n, 1n, 9n].map((c) => hotp(secret, c))).toEqual(['755224', '287082', '520489']);
  });

  it('verifies TOTP codes within one step of drift and returns the step', () => {
    const totp = createTotp();
    const secret = totp.newSecret();
    const at = new Date('2026-12-04T12:00:10Z');
    const step = BigInt(Math.floor(at.getTime() / 30_000));
    const code = hotpFromBase32(secret, step - 1n);
    expect(totp.verify(secret, code, at)).toBe(step - 1n);
    expect(totp.verify(secret, hotpFromBase32(secret, step - 3n), at)).toBeNull();
    expect(totp.verify(secret, 'abc123', at)).toBeNull();
  });

  it('seals and opens secrets, and rejects tampering', () => {
    const box = createSecretBox(Buffer.alloc(32, 7).toString('base64'));
    const sealed = box.seal('JBSWY3DPEHPK3PXP');
    expect(sealed).not.toContain('JBSWY3DPEHPK3PXP');
    expect(box.open(sealed)).toBe('JBSWY3DPEHPK3PXP');
    const parts = sealed.split('.');
    parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => box.open(parts.join('.'))).toThrow();
  });

  it('hashes tokens deterministically', () => {
    const t = tokens.random();
    expect(t.length).toBeGreaterThan(40);
    expect(tokens.hash(t)).toBe(tokens.hash(t));
    expect(tokens.hash(t)).not.toBe(t);
  });
});

function hotpFromBase32(secret: string, counter: bigint) {
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = secret
    .split('')
    .map((c) => B32.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  return hotp(Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2))), counter);
}
