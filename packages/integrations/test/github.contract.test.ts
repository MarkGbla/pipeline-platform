import { generateKeyPairSync } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createGitHubAppClient } from '../src/github/app-client';

let server: Server;
let baseUrl = '';
const seen: string[] = [];
let secondaryLimitOnce = true;

beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push(`${req.method} ${req.url} ${req.headers.authorization?.split(' ')[0]}`);
    res.setHeader('content-type', 'application/json');
    const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
      for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    if (req.url === '/app/installations/42/access_tokens')
      return send(201, { token: 'ghs_install', expires_at: new Date(Date.now() + 3600_000).toISOString() });
    if (req.url?.startsWith('/installation/repositories'))
      return send(200, {
        total_count: 1,
        repositories: [
          {
            id: 7,
            full_name: 'org/repo',
            default_branch: 'main',
            private: false,
            html_url: 'https://github.com/org/repo',
          },
        ],
      });
    if (req.url === '/repos/org/repo/contents/LICENSE') {
      if (secondaryLimitOnce) {
        secondaryLimitOnce = false;
        return send(403, { message: 'You have exceeded a secondary rate limit' }, { 'retry-after': '1' });
      }
      return send(200, {
        type: 'file',
        encoding: 'base64',
        content: Buffer.from('MIT License').toString('base64'),
      });
    }
    const at = '2026-12-01T10:00:00Z';
    const user = { login: 'ada', avatar_url: 'https://avatars.githubusercontent.com/u/1' };
    if (req.url === '/repos/org/repo')
      return send(200, { id: 7, full_name: 'org/repo', pushed_at: at, open_issues_count: 5 });
    if (req.url?.startsWith('/repos/org/repo/commits'))
      return send(200, [
        {
          sha: 'abcdef1234567',
          html_url: 'c',
          author: user,
          commit: { message: 'Fix map\n\nLonger body', committer: { date: at } },
        },
      ]);
    if (req.url?.startsWith('/repos/org/repo/pulls?state=open'))
      return send(200, [
        { number: 3, state: 'open' },
        { number: 4, state: 'open' },
      ]);
    if (req.url?.startsWith('/repos/org/repo/pulls'))
      return send(200, [
        {
          number: 2,
          title: 'Add wells',
          state: 'closed',
          merged_at: at,
          closed_at: at,
          updated_at: at,
          html_url: 'p',
          user,
        },
        {
          number: 1,
          title: 'Old idea',
          state: 'closed',
          merged_at: null,
          closed_at: at,
          updated_at: at,
          html_url: 'p',
          user,
        },
      ]);
    if (req.url?.startsWith('/repos/org/repo/issues'))
      return send(200, [
        { number: 3, title: 'A pull request', pull_request: {}, created_at: at, html_url: 'i', user },
        { number: 9, title: 'Broken link', created_at: at, html_url: 'i', user },
      ]);
    if (req.url?.startsWith('/repos/org/gone')) return send(404, { message: 'Not Found' });
    return send(404, { message: 'Not Found' });
  });
  await new Promise<void>((r) => server.listen(0, r));
  baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => new Promise((r) => server.close(r)));

const client = () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return createGitHubAppClient({
    appId: '1',
    privateKey: privateKey.export({ type: 'pkcs1', format: 'pem' }).toString(),
    baseUrl,
  });
};

describe('GitHubClient contract: GitHub App (fake API)', () => {
  it('snapshots recent activity: first commit line, merged vs closed, issues without pull requests', async () => {
    const a = await client().getActivity(42, 'org/repo', 'main');
    expect(a).toEqual({
      pushedAt: '2026-12-01T10:00:00Z',
      openPulls: 2,
      openIssues: 3, // GitHub's 5 includes the 2 open pull requests
      commits: [
        {
          sha: 'abcdef1',
          message: 'Fix map',
          author: 'ada',
          avatar: 'https://avatars.githubusercontent.com/u/1',
          at: '2026-12-01T10:00:00Z',
          url: 'c',
        },
      ],
      pulls: [
        {
          number: 2,
          title: 'Add wells',
          state: 'merged',
          author: 'ada',
          avatar: 'https://avatars.githubusercontent.com/u/1',
          at: '2026-12-01T10:00:00Z',
          url: 'p',
        },
        {
          number: 1,
          title: 'Old idea',
          state: 'closed',
          author: 'ada',
          avatar: 'https://avatars.githubusercontent.com/u/1',
          at: '2026-12-01T10:00:00Z',
          url: 'p',
        },
      ],
      issues: [
        {
          number: 9,
          title: 'Broken link',
          author: 'ada',
          avatar: 'https://avatars.githubusercontent.com/u/1',
          at: '2026-12-01T10:00:00Z',
          url: 'i',
        },
      ],
    });
    expect(await client().getActivity(42, 'org/gone', 'main')).toBeNull();
  });

  it('lists installation repositories using an installation token', async () => {
    expect(await client().listInstallationRepositories(42)).toEqual([
      {
        id: 7,
        fullName: 'org/repo',
        defaultBranch: 'main',
        private: false,
        htmlUrl: 'https://github.com/org/repo',
      },
    ]);
    expect(seen).toContain('POST /app/installations/42/access_tokens bearer');
    expect(seen.some((s) => s.startsWith('GET /installation/repositories') && s.endsWith('token'))).toBe(
      true,
    );
  });
  it('reads a file, retrying after a secondary rate limit', async () => {
    expect(
      await client().getFileContent({ installationId: 42, owner: 'org', repo: 'repo', path: 'LICENSE' }),
    ).toBe('MIT License');
    expect(seen.filter((s) => s.startsWith('GET /repos/org/repo/contents/LICENSE')).length).toBe(2);
  });
  it('returns null for a missing file', async () => {
    expect(
      await client().getFileContent({ installationId: 42, owner: 'org', repo: 'repo', path: 'NOPE' }),
    ).toBeNull();
  });
});
