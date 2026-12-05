import { NextResponse, type NextRequest } from 'next/server';
import { hostsFromEnv, routeForHost } from './server/hosts';

/**
 * P4.1: per-request CSP nonce plus secure headers, and an Origin check on state-changing API calls.
 * Next.js reads the nonce from the request's CSP header and applies it to its own scripts (every page is dynamic).
 */
const CROSS_SITE_ALLOWED = [
  '/api/webhooks/', // HMAC-signed (GitHub) or signed-token (email provider) callbacks
  '/api/v1/unsubscribe', // RFC 8058 one-click: posted by mail providers, authorized by the signed token
  '/api/auth/', // Auth.js has its own CSRF token
];
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csp(nonce: string, dev: boolean, https = true) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // shortcut: inline style attributes need 'unsafe-inline'; move to nonce'd styles if we drop all style={} usage.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Sign-in with GitHub posts to Auth.js, which redirects to github.com; browsers apply form-action to that redirect.
    "form-action 'self' https://github.com",
    "frame-ancestors 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/** A browser request from another site trying to change state. Requests without Origin (non-browser clients) pass. */
export function crossSite(req: Pick<NextRequest, 'method' | 'headers' | 'nextUrl'>) {
  const path = req.nextUrl.pathname;
  if (SAFE.has(req.method) || !path.startsWith('/api/') || CROSS_SITE_ALLOWED.some((p) => path.startsWith(p)))
    return false;
  if (req.headers.get('sec-fetch-site') === 'cross-site') return true;
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  } catch {
    return true;
  }
}

export function proxy(req: NextRequest) {
  const route = routeForHost(
    hostsFromEnv(),
    req.headers.get('x-forwarded-host') ?? req.headers.get('host'),
    req.nextUrl.pathname,
    req.nextUrl.search,
  );
  if (route.kind === 'redirect') return NextResponse.redirect(route.url, 307);
  if (route.kind === 'deny')
    return NextResponse.json(
      { error: { code: route.status === 421 ? 'host.unknown' : 'not_found' } },
      { status: route.status },
    );
  if (crossSite(req))
    return NextResponse.json(
      { error: { code: 'csrf.origin', message: 'Cross-site request refused' } },
      { status: 403 },
    );

  const nonce = btoa(crypto.randomUUID());
  // Over plain HTTP (local or a self-host without TLS) HSTS and upgrades would break the site.
  const https = (req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '')) === 'https';
  const policy = csp(nonce, process.env.NODE_ENV === 'development', https);
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', policy);
  if (https) res.headers.set('strict-transport-security', 'max-age=63072000; includeSubDomains; preload');
  res.headers.set('x-content-type-options', 'nosniff');
  res.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  res.headers.set(
    'permissions-policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  );
  res.headers.set('x-frame-options', 'DENY');
  res.headers.set('cross-origin-opener-policy', 'same-origin');
  return res;
}

export const config = {
  // Everything except static assets.
  matcher: [{ source: '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)' }],
};
