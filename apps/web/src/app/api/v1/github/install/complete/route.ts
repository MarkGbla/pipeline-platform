import { GitHubInstallCompleteBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Called by the setup page GitHub redirects to; returns the repositories the user may link. */
export const POST = apiHandler({ body: GitHubInstallCompleteBody }, async ({ actor, body, services }) => ({
  body: await services.github.completeInstall(actor, body),
}));
