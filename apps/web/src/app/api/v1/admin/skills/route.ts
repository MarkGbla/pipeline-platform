import { SkillBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ body: SkillBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.contributors.addSkill(actor, body, meta),
}));
