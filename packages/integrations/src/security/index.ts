import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import type { SecretBox, Signer, Tokens, Totp, WebhookVerifier } from '@pipeline/domain';

/** AES-256-GCM. `key` is 32 bytes (base64 in ENCRYPTION_KEY). Format: v1.<iv>.<tag>.<ciphertext> (base64url). */
export function createSecretBox(keyBase64: string): SecretBox {
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes, base64-encoded');
  return {
    seal(plain) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
      return ['v1', iv, c.getAuthTag(), body]
        .map((p) => (typeof p === 'string' ? p : p.toString('base64url')))
        .join('.');
    },
    open(sealed) {
      const [v, iv, tag, body] = sealed.split('.');
      if (v !== 'v1' || !iv || !tag || !body) throw new Error('unsupported sealed value');
      const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
      d.setAuthTag(Buffer.from(tag, 'base64url'));
      return Buffer.concat([d.update(Buffer.from(body, 'base64url')), d.final()]).toString('utf8');
    },
  };
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const toBase32 = (buf: Buffer) => {
  let bits = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map((c) => B32[parseInt(c.padEnd(5, '0'), 2)]).join('');
};
const trimPadding = (s: string) => {
  let end = s.length;
  while (end > 0 && s[end - 1] === '=') end--;
  return s.slice(0, end);
};
const fromBase32 = (s: string) => {
  const bits = trimPadding(s)
    .toUpperCase()
    .split('')
    .map((c) => {
      const i = B32.indexOf(c);
      if (i < 0) throw new Error('invalid base32');
      return i.toString(2).padStart(5, '0');
    })
    .join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
};

/** RFC 6238 TOTP: SHA-1, 30 s steps, 6 digits (what authenticator apps expect). */
export function hotp(secret: Buffer, counter: bigint): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(counter);
  const h = createHmac('sha1', secret).update(msg).digest();
  const o = h[h.length - 1]! & 0xf;
  const n = ((h[o]! & 0x7f) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!;
  return (n % 1_000_000).toString().padStart(6, '0');
}

export function createTotp(issuer = 'Pipeline'): Totp {
  return {
    newSecret: () => toBase32(randomBytes(20)),
    verify(secret, code, at) {
      if (!/^\d{6}$/.test(code)) return null;
      const key = fromBase32(secret);
      const step = BigInt(Math.floor(at.getTime() / 30_000));
      for (const s of [step, step - 1n, step + 1n]) {
        if (timingSafeEqual(Buffer.from(hotp(key, s)), Buffer.from(code))) return s;
      }
      return null;
    },
    uri: (secret, label) =>
      `otpauth://totp/${encodeURIComponent(`${issuer}:${label}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`,
  };
}

export const tokens: Tokens = {
  random: () => randomBytes(32).toString('base64url'),
  hash: (t) => createHash('sha256').update(t).digest('hex'),
};

/** HMAC-SHA256 signed tokens: base64url(payload).base64url(mac). Payload carries `exp` (unix seconds). */
export function createSigner(secret: string, now: () => number = Date.now): Signer {
  if (secret.length < 16) throw new Error('signer secret must be at least 16 characters');
  const mac = (data: string) => createHmac('sha256', secret).update(data).digest('base64url');
  return {
    sign(payload, ttlSeconds) {
      const body = Buffer.from(
        JSON.stringify({ ...payload, exp: Math.floor(now() / 1000) + ttlSeconds }),
      ).toString('base64url');
      return `${body}.${mac(body)}`;
    },
    verify<T extends Record<string, unknown>>(token: string): T | null {
      const [body, sig] = token.split('.');
      if (!body || !sig) return null;
      const expected = Buffer.from(mac(body));
      const given = Buffer.from(sig);
      if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
      try {
        const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T & { exp?: number };
        if (typeof payload.exp !== 'number' || payload.exp * 1000 < now()) return null;
        return payload;
      } catch {
        return null;
      }
    },
  };
}

/** GitHub `X-Hub-Signature-256: sha256=<hex>` over the raw request body. */
export function createGitHubWebhookVerifier(secret: string): WebhookVerifier {
  return {
    verify(rawBody, header) {
      if (!secret || !header?.startsWith('sha256=')) return false;
      const expected = Buffer.from(
        `sha256=${createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')}`,
      );
      const given = Buffer.from(header);
      return expected.length === given.length && timingSafeEqual(expected, given);
    },
  };
}
