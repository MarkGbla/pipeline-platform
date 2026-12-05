import { describe, expect, it } from 'vitest';
import { crossSite, csp } from './proxy';

const req = (method: string, path: string, h: Record<string, string>) =>
  ({
    method,
    nextUrl: new URL(`https://pipeline.example${path}`),
    headers: new Headers({ host: 'pipeline.example', ...h }),
  }) as never;

describe('proxy (P4.1)', () => {
  it('refuses cross-site state changes on the API', () => {
    expect(crossSite(req('POST', '/api/v1/projects', { origin: 'https://evil.example' }))).toBe(true);
    expect(crossSite(req('POST', '/api/v1/projects', { 'sec-fetch-site': 'cross-site' }))).toBe(true);
    expect(crossSite(req('POST', '/api/v1/projects', { origin: 'https://pipeline.example' }))).toBe(false);
    expect(crossSite(req('GET', '/api/v1/projects', { origin: 'https://evil.example' }))).toBe(false);
    expect(crossSite(req('POST', '/api/v1/projects', {}))).toBe(false); // non-browser client
  });

  it('lets signed callbacks through', () => {
    expect(crossSite(req('POST', '/api/webhooks/github', { 'sec-fetch-site': 'cross-site' }))).toBe(false);
    expect(crossSite(req('POST', '/api/v1/unsubscribe', { origin: 'https://mail.example' }))).toBe(false);
  });

  it('builds a strict CSP', () => {
    const p = csp('abc', false);
    expect(p).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(p).toContain("frame-ancestors 'none'");
    expect(p).not.toContain('unsafe-eval');
    expect(csp('abc', false, false)).not.toContain('upgrade-insecure-requests');
  });
});
