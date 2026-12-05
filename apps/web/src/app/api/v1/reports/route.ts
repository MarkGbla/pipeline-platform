import { ReportBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Report a public project or contributor profile (signed in, rate limited). */
export const POST = apiHandler({ body: ReportBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.moderation.report(actor, body, meta),
}));
