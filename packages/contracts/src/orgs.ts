import { z } from 'zod';

export const OrgTypeEnum = z.enum(['NGO', 'GOVERNMENT', 'COMPANY', 'ACADEMIC', 'FUNDER', 'OTHER']);
export const OrgRoleEnum = z.enum(['OWNER', 'ADMIN', 'MEMBER', 'FUNDING_APPROVER']);
export const OrgCreateBody = z.object({
  name: z.string().trim().min(2).max(120),
  type: OrgTypeEnum,
  website: z
    .url({ protocol: /^https?$/ })
    .max(300)
    .optional(),
  description: z.string().max(2000).optional(),
});
export const OrgUpdateBody = z.object({
  revision: z.number().int().nonnegative(),
  name: z.string().trim().min(2).max(120).optional(),
  website: z
    .url({ protocol: /^https?$/ })
    .max(300)
    .nullable()
    .optional(),
  description: z.string().max(2000).nullable().optional(),
});
export const OrgInviteBody = z.object({ email: z.email().max(254), role: OrgRoleEnum });
export const OrgMemberParams = z.object({ id: z.uuid(), userId: z.uuid() });
export const OrgInvitationParams = z.object({ id: z.uuid(), invitationId: z.uuid() });
export const RoleBody = z.object({ role: OrgRoleEnum });
export const TransferBody = z.object({ toUserId: z.uuid() });
export const AcceptInvitationBody = z.object({ token: z.string().min(20).max(200) });
