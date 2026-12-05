import { AnswerParams, ApplicationAnswerBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: AnswerParams }, async ({ actor, params, services }) => ({
  body: await services.application.history(actor, params.id, params.questionId),
}));

export const POST = apiHandler(
  { params: AnswerParams, body: ApplicationAnswerBody },
  async ({ actor, params, body, services, meta }) => {
    const a = services.application;
    const { id, questionId } = params;
    return {
      body:
        body.action === 'edit'
          ? await a.editAnswer(actor, id, questionId, body.value, body.revision, meta)
          : body.action === 'confirm'
            ? await a.confirmAnswer(actor, id, questionId, body.value, body.revision, meta)
            : body.action === 'accept_suggestion'
              ? await a.acceptSuggestion(actor, id, questionId, meta)
              : await a.rejectSuggestion(actor, id, questionId, meta),
    };
  },
);
