import { AuditQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ query: AuditQuery }, async ({ actor, query, services }) => ({
  body: await services.audit.list(actor, query),
}));
