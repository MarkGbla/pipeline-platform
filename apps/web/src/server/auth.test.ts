import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('./container', () => ({ getContainer: () => ({ authAdapter: {}, email: { send: vi.fn() } }) }));
process.env.AUTH_GITHUB_ID = 'gh';
process.env.AUTH_GITHUB_SECRET = 's';
process.env.AUTH_GOOGLE_ID = 'g';
process.env.AUTH_GOOGLE_SECRET = 's';
process.env.AUTH_OIDC_ISSUER = 'https://sso.example.org/realms/x';
const { buildAuthConfig } = await import('./auth');

describe('auth config', () => {
  const cfg = buildAuthConfig();

  it('never links OAuth accounts to existing users by email', () => {
    for (const p of cfg.providers) {
      const opts = typeof p === 'function' ? p() : p;
      const merged = { ...(opts as object), ...((opts as { options?: object }).options ?? {}) } as {
        allowDangerousEmailAccountLinking?: boolean;
      };
      expect(merged.allowDangerousEmailAccountLinking ?? false).toBe(false);
    }
  });

  it('offers a generic OIDC provider when configured', () => {
    expect(cfg.providers.some((p) => (typeof p === 'function' ? p() : p).id === 'oidc')).toBe(true);
  });

  it('asks GitHub for login scopes only', () => {
    const gh = cfg.providers
      .map((p) => (typeof p === 'function' ? p() : p))
      .find((p) => p.id === 'github') as {
      authorization?: { params?: { scope?: string } };
      options?: { authorization?: { params?: { scope?: string } } };
    };
    expect(gh.options?.authorization?.params?.scope ?? gh.authorization?.params?.scope).toBe(
      'read:user user:email',
    );
  });

  it('uses database sessions and never exposes the session token', async () => {
    expect(cfg.session?.strategy).toBe('database');
    const out = await cfg.callbacks!.session!({
      session: { sessionToken: 'secret-token', userId: 'u1', expires: new Date('2026-12-11') },
      user: { id: 'u1', email: 'a@b.c', name: null, image: null, platformRoles: ['ADMIN'] },
    } as never);
    expect(JSON.stringify(out)).not.toContain('secret-token');
    expect(out).toEqual({
      expires: new Date('2026-12-11'),
      user: { id: 'u1', email: 'a@b.c', name: null, image: null, platformRoles: ['ADMIN'] },
    });
  });
});
