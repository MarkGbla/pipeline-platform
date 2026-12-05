import { AdmissionQueueQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ query: AdmissionQueueQuery }, async ({ actor, query, services }) => ({
  body: await services.admission.queue(actor, { ...query, states: query.state }),
}));
