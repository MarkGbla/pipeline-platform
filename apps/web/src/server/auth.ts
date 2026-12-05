import { hashIp } from './apiHandler';
import 'server-only';
import type { PlatformRole } from '@pipeline/domain';
import NextAuth, { type NextAuthConfig } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';
import type { Provider } from 'next-auth/providers';
import { getContainer } from './container';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      platformRoles: PlatformRole[];
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

const SESSION_MAX_AGE = 7 * 24 * 3600; // idle timeout: database sessions slide on activity (updateAge)

/** Exported for the config test: no provider may auto-link accounts by email. */
export function buildAuthConfig(): NextAuthConfig {
  const c = getContainer();
  const secure = (process.env.AUTH_URL ?? '').startsWith('https://');

  const providers: Provider[] = [
    {
      // Magic link through our EmailProvider port: the provider-independent sign-in path (DPG indicator 4).
      id: 'email',
      type: 'email',
      name: 'Email',
      maxAge: 15 * 60,
      async sendVerificationRequest({ identifier, url, request }) {
        const ip = request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
        await c.services.identity.allowSignInEmail(identifier, ip ? hashIp(ip) : undefined); // throws when rate limited: Auth.js shows its error page
        const host = new URL(url).host;
        await c.email.send({
          to: identifier,
          subject: `Sign in to Pipeline`,
          text: `Sign in to Pipeline (${host}):\n\n${url}\n\nThis link expires in 15 minutes. If you did not request it, ignore this email.`,
        });
      },
    },
  ];
  // Login scopes only; repository access goes through the separate GitHub App installation.
  if (process.env.AUTH_GITHUB_ID)
    providers.push(GitHub({ authorization: { params: { scope: 'read:user user:email' } } }));
  if (process.env.AUTH_GOOGLE_ID) providers.push(Google);
  // Any standards OIDC provider (Keycloak, Authentik, Zitadel...) for self-hosters (P4.6).
  if (process.env.AUTH_OIDC_ISSUER)
    providers.push({
      id: 'oidc',
      name: process.env.AUTH_OIDC_NAME ?? 'SSO',
      type: 'oidc',
      issuer: process.env.AUTH_OIDC_ISSUER,
      clientId: process.env.AUTH_OIDC_ID,
      clientSecret: process.env.AUTH_OIDC_SECRET,
    });

  return {
    adapter: c.authAdapter,
    providers,
    pages: { signIn: '/signin', verifyRequest: '/signin?sent=1', error: '/signin' },
    session: { strategy: 'database', maxAge: SESSION_MAX_AGE, updateAge: 24 * 3600 },
    trustHost: true,
    useSecureCookies: secure,
    cookies: secure
      ? {
          sessionToken: {
            name: '__Host-authjs.session-token',
            options: { httpOnly: true, sameSite: 'lax', path: '/', secure: true },
          },
        }
      : undefined,
    events: {
      // Security notice for every new sign-in; never blocks signing in.
      async signIn({ user }) {
        if (user.id) await c.services.identity.recordSignIn(user.id).catch(() => undefined);
      },
    },
    callbacks: {
      // Return an explicit whitelist: with database sessions the incoming object is the raw Session row
      // (including sessionToken), which must never reach /api/auth/session or the client.
      session({ session, user }) {
        const u = user as typeof user & { platformRoles?: PlatformRole[] };
        return {
          expires: session.expires,
          user: {
            id: u.id,
            name: u.name ?? null,
            email: u.email ?? null,
            image: u.image ?? null,
            platformRoles: u.platformRoles ?? [],
          },
        } as typeof session;
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => buildAuthConfig());
