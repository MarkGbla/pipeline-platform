import { AnswerBody, AnswerParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const PUT = apiHandler(
  { params: AnswerParams, body: AnswerBody },
  async ({ actor, params, body, services, meta }) => {
    await services.assessment.answer(actor, params.id, params.questionId, body.value, meta);
    return { status: 204 };
  },
);
