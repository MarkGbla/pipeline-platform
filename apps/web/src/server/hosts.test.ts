import { describe, expect, it } from 'vitest';
import { allowedHosts, hostsFromEnv, routeForHost } from './hosts';

const on = hostsFromEnv({ APP_URL: 'https://pipeline.example', ADMIN_HOST: 'admin.pipeline.example' });
const off = hostsFromEnv({ AUTH_URL: 'https://pipeline.example' });

describe('admin subdomain routing', () => {
  it('without ADMIN_HOST nothing changes: admin stays at /admin', () => {
    expect(routeForHost(off, 'pipeline.example', '/admin/jobs')).toEqual({ kind: 'next' });
    expect(routeForHost(off, 'anything.example', '/')).toEqual({ kind: 'next' });
    expect(allowedHosts(off)).toBeNull();
  });

  it('the main site sends admin pages to the admin host and refuses the admin API', () => {
    expect(routeForHost(on, 'pipeline.example', '/admin/jobs', '?x=1')).toEqual({
      kind: 'redirect',
      url: 'https://admin.pipeline.example/admin/jobs?x=1',
    });
    expect(routeForHost(on, 'pipeline.example', '/api/v1/admin/audit')).toEqual({
      kind: 'deny',
      status: 404,
    });
    expect(routeForHost(on, 'pipeline.example', '/explore')).toEqual({ kind: 'next' });
    expect(routeForHost(on, 'pipeline.example', '/administration')).toEqual({ kind: 'next' });
  });

  it('the admin host serves admin pages (with its own sign-in), the API and account only', () => {
    expect(routeForHost(on, 'admin.pipeline.example', '/')).toEqual({
      kind: 'redirect',
      url: 'https://admin.pipeline.example/admin',
    });
    expect(routeForHost(on, 'admin.pipeline.example', '/signin', '?sent=1')).toEqual({
      kind: 'redirect',
      url: 'https://admin.pipeline.example/admin/signin?sent=1',
    });
    for (const p of [
      '/admin/jobs',
      '/admin/signin',
      '/api/v1/admin/audit',
      '/api/auth/callback/email',
      '/account',
    ])
      expect(routeForHost(on, 'admin.pipeline.example', p), p).toEqual({ kind: 'next' });
    expect(routeForHost(on, 'admin.pipeline.example', '/explore')).toEqual({ kind: 'deny', status: 404 });
  });

  it('refuses hosts we do not serve (Host-header poisoning of sign-in links)', () => {
    expect(routeForHost(on, 'evil.example', '/api/auth/signin/email')).toEqual({ kind: 'deny', status: 421 });
    expect(routeForHost(on, null, '/')).toEqual({ kind: 'deny', status: 421 });
    expect(allowedHosts(on)).toEqual(['pipeline.example', 'admin.pipeline.example']);
  });

  it('EXTRA_HOSTS adds main-site hosts (a dev tunnel) and nothing else', () => {
    const tunnel = hostsFromEnv({ APP_URL: 'http://localhost:3000', EXTRA_HOSTS: ' Demo.ngrok-free.app , ' });
    expect(allowedHosts(tunnel)).toEqual(['localhost:3000', 'demo.ngrok-free.app']);
    expect(routeForHost(tunnel, 'demo.ngrok-free.app', '/explore')).toEqual({ kind: 'next' });
    expect(routeForHost(tunnel, 'evil.example', '/')).toEqual({ kind: 'deny', status: 421 });
  });

  it('without AUTH_URL the host check applies even when there is no admin subdomain', () => {
    const plain = hostsFromEnv({ APP_URL: 'http://localhost:3000' });
    expect(routeForHost(plain, 'localhost:3000', '/admin/jobs')).toEqual({ kind: 'next' });
    expect(routeForHost(plain, 'evil.example', '/')).toEqual({ kind: 'deny', status: 421 });
  });
});
