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

export const ApplicationExportQuery = z.object({ format: z.enum(['md', 'txt', 'json']).default('md') });
export const ExternalStatusBody = z.object({
  state: z.enum([
    'SUBMITTED',
    'IN_REVIEW',
    'CHANGES_REQUESTED',
    'DECLINED',
    'RECOGNIZED_PENDING_VERIFICATION',
  ]),
  submittedOn: z.coerce.date(),
  registryUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .optional(),
  note: z.string().trim().max(2000).optional(),
});
export const RegistryVerifyBody = z.object({ url: z.url({ protocol: /^https$/ }).max(500) });
export const RegistryRevokeBody = z.object({ reason: z.string().trim().min(10).max(2000) });
