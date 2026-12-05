import { z } from 'zod';

/** Shape is checked against the question in the domain; here only size and JSON kind. */
const AnswerValue = z.union([z.string().max(10_000), z.boolean(), z.array(z.string().max(2000)).max(100)]);
export const ApplicationAnswerBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('edit'), value: AnswerValue, revision: z.number().int().min(0).optional() }),
  z.object({
    action: z.literal('confirm'),
    value: AnswerValue.optional(),
    revision: z.number().int().min(0).optional(),
  }),
  z.object({ action: z.literal('accept_suggestion') }),
  z.object({ action: z.literal('reject_suggestion') }),
]);
