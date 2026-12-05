import { z } from 'zod';

export const IdParams = z.object({ id: z.uuid() });
export const ProfilePatchBody = z
  .object({
    displayName: z.string().trim().min(1).max(80).nullable(),
    avatarUrl: z
      .url({ protocol: /^https$/ })
      .max(500)
      .nullable(),
    bio: z.string().max(1000).nullable(),
    locale: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
    timezone: z.string().min(1).max(64),
    showName: z.boolean(),
    showAvatar: z.boolean(),
    showBio: z.boolean(),
  })
  .partial()
  .strict();
export const TotpCodeBody = z.object({ code: z.string().regex(/^\d{6}$/) });
export const DeletionRequestBody = z.object({ note: z.string().max(2000).optional() });
export const AccessGrantBody = z.object({
  targetType: z.enum(['project', 'organization']),
  targetId: z.uuid(),
  reason: z.string().trim().min(10).max(500),
  minutes: z.number().int().min(1).max(60),
});
export const AuditQuery = z.object({
  actorUserId: z.uuid().optional(),
  targetType: z.string().max(40).optional(),
  targetId: z.string().max(64).optional(),
  action: z.string().max(80).optional(),
  before: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const OrgVerificationBody = z.object({
  legalName: z.string().trim().min(2).max(200),
  registrationCountry: z.string().regex(/^[A-Za-z]{2}$/),
  registrationNumber: z.string().trim().max(100).optional(),
  website: z.url({ protocol: /^https?$/ }).max(300),
  officialEmail: z.email().max(320),
  documents: z
    .array(z.url({ protocol: /^https$/ }).max(500))
    .min(1)
    .max(10),
  contactName: z.string().trim().min(2).max(200),
});
export const OrgVerificationDecisionBody = z.object({
  decision: z.enum(['VERIFIED', 'REJECTED', 'INFO_REQUESTED']),
  reason: z.string().trim().min(10).max(2000),
});
export const ReasonBody = z.object({ reason: z.string().trim().min(10).max(2000) });

export const DataRequestBody = z.object({
  type: z.enum(['EXPORT', 'CORRECTION', 'OBJECTION']),
  note: z.string().trim().max(2000).optional(),
});
export const DataRequestHandleBody = z.object({
  status: z.enum(['IN_PROGRESS', 'COMPLETED', 'REJECTED']),
  resolution: z.string().trim().max(2000).optional(),
});
