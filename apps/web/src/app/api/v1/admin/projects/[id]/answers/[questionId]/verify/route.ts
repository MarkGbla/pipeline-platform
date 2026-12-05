import { AnswerParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ params: AnswerParams }, async ({ actor, params, services, meta }) => {
  await services.assessment.verifyAnswer(actor, params.id, params.questionId, meta);
  return { status: 204 };
});
