import type { GitHubClient, GitHubRepository } from '@pipeline/domain';
import { App, Octokit, RequestError } from 'octokit';

/**
 * GitHub App client using short-lived installation tokens. The `octokit` package bundles the retry and
 * throttling plugins: primary rate limits wait for reset, secondary limits back off and retry.
 */
export function createGitHubAppClient(cfg: {
  appId: string;
  privateKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}): GitHubClient {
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
