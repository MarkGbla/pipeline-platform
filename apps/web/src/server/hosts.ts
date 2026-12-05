/**
 * Admin subdomain (ADMIN_HOST, e.g. `admin.pipeline.example` or `admin.localhost:3000`). Unset: admin lives at /admin
 * on the main host, as before. Set: the admin area and admin API only answer on that host, and it has its own sign-in
 * (session cookies are host-only), so a main-site session never reaches admin pages.
 */
/** `authUrl`: AUTH_URL is set, so Auth.js pins every link to it and the Host header can't redirect sign-in links. */
/** `extra`: EXTRA_HOSTS, more hosts for the main site (e.g. a dev tunnel), comma-separated. */
export type Hosts = { app: URL | null; admin: string | null; authUrl: boolean; extra: string[] };

export function hostsFromEnv(env: Record<string, string | undefined> = process.env): Hosts {
  const raw = env.APP_URL ?? env.AUTH_URL;
  return {
    app: raw ? new URL(raw) : null,
    admin: env.ADMIN_HOST?.trim().toLowerCase() || null,
    authUrl: !!env.AUTH_URL,
    extra: (env.EXTRA_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  };
}

/**
 * Hosts we answer on whenever Auth.js trusts the Host header (no AUTH_URL): the main site and the admin host.
 * Anything else could make sign-in emails link to an attacker's domain.
 */
export const allowedHosts = (h: Hosts) =>
  h.app && !h.authUrl ? [h.app.host, ...(h.admin ? [h.admin] : []), ...h.extra] : null;

const ADMIN_HOST_PATHS = ['/admin', '/api/', '/account'];

export type Route = { kind: 'next' } | { kind: 'redirect'; url: string } | { kind: 'deny'; status: number };

export function routeForHost(h: Hosts, host: string | null, path: string, search = ''): Route {
  const allowed = allowedHosts(h);
  const here = (host ?? '').toLowerCase();
  if (allowed && !allowed.includes(here)) return { kind: 'deny', status: 421 }; // misdirected: not a host we serve
  if (!h.admin || !h.app) return { kind: 'next' };
  const adminOrigin = `${h.app.protocol}//${h.admin}`;
  if (here === h.admin) {
    if (path === '/') return { kind: 'redirect', url: `${adminOrigin}/admin` };
    // Auth.js sends sign-in, "check your email" and errors to /signin: here that is the admin console's own page.
    if (path === '/signin') return { kind: 'redirect', url: `${adminOrigin}/admin/signin${search}` };
    if (ADMIN_HOST_PATHS.some((p) => path === p || path.startsWith(p.endsWith('/') ? p : `${p}/`)))
      return { kind: 'next' };
    // Not a redirect to the main site: Next.js makes same-origin-looking redirects relative, which can loop locally.
    return { kind: 'deny', status: 404 };
  }
  if (path.startsWith('/api/v1/admin/') || path === '/api/v1/admin') return { kind: 'deny', status: 404 };
  if (path === '/admin' || path.startsWith('/admin/'))
    return { kind: 'redirect', url: `${adminOrigin}${path}${search}` };
  return { kind: 'next' };
}
