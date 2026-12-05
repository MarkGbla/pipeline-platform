import type { GitHubClient, GitHubRepository } from '@pipeline/domain';
import { App, Octokit, RequestError } from 'octokit';

/**
 * GitHub App client using short-lived installation tokens. The `octokit` package bundles the retry and
 * throttling plugins: primary rate limits wait for reset, secondary limits back off and retry.
 */
export function createGitHubAppClient(cfg: {
  appId: string;
  privateKey: string;
  /** OAuth credentials of the GitHub App, used only to verify the installing user's access. */
  clientId?: string;
  clientSecret?: string;
  baseUrl?: string;
  /** github.com for the OAuth code exchange; overridable for tests and GHES. */
  oauthBaseUrl?: string;
  fetch?: typeof fetch;
}): GitHubClient {
  const doFetch = cfg.fetch ?? fetch;
  const apiBase = cfg.baseUrl ?? 'https://api.github.com';
  const [ownerOf, repoOf] = [(f: string) => f.split('/')[0]!, (f: string) => f.split('/')[1]!];
  const notFound = (e: unknown) => e instanceof RequestError && (e.status === 404 || e.status === 403);
  const MaxRetries = 2;
  const ThrottledOctokit = Octokit.defaults({
    ...(cfg.baseUrl ? { baseUrl: cfg.baseUrl } : {}),
    ...(cfg.fetch ? { request: { fetch: cfg.fetch } } : {}),
    throttle: {
      onRateLimit: (_after: number, _opts: unknown, _o: unknown, retryCount: number) =>
        retryCount < MaxRetries,
      onSecondaryRateLimit: (_after: number, _opts: unknown, _o: unknown, retryCount: number) =>
        retryCount < MaxRetries,
    },
  });
  const app = new App({ appId: cfg.appId, privateKey: cfg.privateKey, Octokit: ThrottledOctokit });

  return {
    async listInstallationRepositories(installationId) {
      const octokit = await app.getInstallationOctokit(installationId);
      const repos = await octokit.paginate(octokit.rest.apps.listReposAccessibleToInstallation, {
        per_page: 100,
      });
      return repos.map((r): GitHubRepository => ({
        id: Number(r.id),
        fullName: r.full_name,
        defaultBranch: r.default_branch,
        private: r.private,
        htmlUrl: r.html_url,
      }));
    },
    async getInstallation(installationId) {
      try {
        const { data } = await app.octokit.rest.apps.getInstallation({ installation_id: installationId });
        const account = data.account as { login?: string; slug?: string; type?: string } | null;
        return {
          id: Number(data.id),
          accountLogin: account?.login ?? account?.slug ?? 'unknown',
          accountType: account?.type ?? 'Organization',
          suspended: !!data.suspended_at,
          permissions: (data.permissions ?? {}) as Record<string, string>,
        };
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    },
    async getRepository(installationId, fullName) {
      const octokit = await app.getInstallationOctokit(installationId);
      try {
        const { data: r } = await octokit.rest.repos.get({
          owner: ownerOf(fullName),
          repo: repoOf(fullName),
        });
        const { data: branch } = await octokit.rest.repos
          .getBranch({ owner: ownerOf(fullName), repo: repoOf(fullName), branch: r.default_branch })
          .catch((e) => {
            if (notFound(e)) return { data: null };
            throw e;
          });
        return {
          id: Number(r.id),
          fullName: r.full_name,
          defaultBranch: r.default_branch,
          private: r.private,
          htmlUrl: r.html_url,
          headSha: branch?.commit.sha ?? null,
        };
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    },
    async getTree(installationId, fullName, ref) {
      const octokit = await app.getInstallationOctokit(installationId);
      const { data } = await octokit.rest.git.getTree({
        owner: ownerOf(fullName),
        repo: repoOf(fullName),
        tree_sha: ref,
        recursive: 'true',
      });
      return {
        truncated: data.truncated,
        entries: data.tree
          .filter((t) => t.type === 'blob' && t.path && t.sha)
          .map((t) => ({ path: t.path!, sha: t.sha!, size: t.size ?? 0 })),
      };
    },
    async userAccessibleRepositoryIds(code, installationId) {
      if (!cfg.clientId || !cfg.clientSecret)
        throw new Error('GitHub App OAuth client id/secret are not configured');
      const tokenRes = await doFetch(`${cfg.oauthBaseUrl ?? 'https://github.com'}/login/oauth/access_token`, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: cfg.clientId, client_secret: cfg.clientSecret, code }),
      });
      const { access_token: token } = (await tokenRes.json()) as { access_token?: string };
      if (!token) return [];
      const ids: number[] = [];
      for (let page = 1; page <= 10; page++) {
        const res = await doFetch(
          `${apiBase}/user/installations/${installationId}/repositories?per_page=100&page=${page}`,
          {
            headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
          },
        );
        if (res.status === 404 || res.status === 403) return [];
        if (!res.ok) throw new Error(`GitHub user installation check failed: ${res.status}`);
        const body = (await res.json()) as { repositories: { id: number }[] };
        ids.push(...body.repositories.map((r) => Number(r.id)));
        if (body.repositories.length < 100) break;
      }
      return ids; // the user token goes out of scope here and is never stored
    },
    async findIssueByMarker(installationId, fullName, marker) {
      const octokit = await app.getInstallationOctokit(installationId);
      const [owner, repo] = fullName.split('/') as [string, string];
      // shortcut: scans the 100 newest issues; a marker on an older issue is missed (fine for retries, which are minutes apart).
      const { data } = await octokit.rest.issues.listForRepo({
        owner,
        repo,
        state: 'all',
        sort: 'created',
        direction: 'desc',
        per_page: 100,
      });
      return data.find((i) => !i.pull_request && i.body?.includes(marker))?.number ?? null;
    },
    async createIssue(installationId, fullName, issue) {
      const octokit = await app.getInstallationOctokit(installationId);
      const [owner, repo] = fullName.split('/') as [string, string];
      const { data } = await octokit.rest.issues.create({ owner, repo, ...issue });
      return { number: data.number };
    },
    async getFileContent({ installationId, owner, repo, path, ref }) {
      const octokit = await app.getInstallationOctokit(installationId);
      try {
        const { data } = await octokit.rest.repos.getContent({ owner, repo, path, ...(ref ? { ref } : {}) });
        if (Array.isArray(data) || data.type !== 'file' || !('content' in data)) return null;
        return Buffer.from(data.content, 'base64').toString('utf8');
      } catch (e) {
        if (e instanceof RequestError && e.status === 404) return null;
        throw e;
      }
    },
  };
}
