import { hashIp } from './apiHandler';
import 'server-only';
import NextAuth, { type NextAuthConfig } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';
import type { Provider } from 'next-auth/providers';
import { getContainer } from './container';
import { allowedHosts, hostsFromEnv } from './hosts';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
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
  const hosts = hostsFromEnv();
  // With an admin subdomain, Auth.js must build links from the request's host; AUTH_URL would force the main host.
  if (hosts.admin && process.env.AUTH_URL)
    throw new Error(
      'ADMIN_HOST is set: use APP_URL for the main site and remove AUTH_URL (see docs/operations/deployment.md)',
    );
  const secure = hosts.app?.protocol === 'https:';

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
        // Never email a sign-in link to a host we don't serve (Host-header poisoning).
        const allowed = allowedHosts(hosts);
        if (allowed && !allowed.includes(host)) throw new Error(`sign-in link for unknown host ${host}`);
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
        const u = user;
        return {
          expires: session.expires,
          user: {
            id: u.id,
            name: u.name ?? null,
            email: u.email ?? null,
            image: u.image ?? null,
          },
        } as typeof session;
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => buildAuthConfig());
