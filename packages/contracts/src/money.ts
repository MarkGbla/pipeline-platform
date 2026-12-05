import { z } from 'zod';

/** ISO 4217 currencies we accept, with their minor-unit exponent. Shared by the domain and the UI. */
export const CURRENCIES = {
  SLE: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  KES: 2,
  NGN: 2,
  GHS: 2,
  ZAR: 2,
  XOF: 0,
  JPY: 0,
  CHF: 2,
  CAD: 2,
  INR: 2,
} as const;
export type Currency = keyof typeof CURRENCIES;
export const isCurrency = (c: string): c is Currency => Object.hasOwn(CURRENCIES, c);

/** "1,234.5" in USD → "123450". Returns null for anything that isn't a plain non-negative amount with ≤ exponent decimals. */
export function toMinor(input: string, currency: Currency): string | null {
  const exp = CURRENCIES[currency];
  const s = input.replace(/[,\s]/g, '');
  const m = /^(\d{1,15})(?:\.(\d+))?$/.exec(s);
  if (!m || (m[2] ?? '').length > exp) return null;
  return BigInt(m[1]! + (m[2] ?? '').padEnd(exp, '0')).toString();
}

/** "123450" in USD → "1234.50". */
export function fromMinor(minor: string, currency: Currency): string {
  const exp = CURRENCIES[currency];
  const neg = minor.startsWith('-');
  const abs = (neg ? minor.slice(1) : minor).padStart(exp + 1, '0');
  return `${neg ? '-' : ''}${exp ? `${abs.slice(0, -exp)}.${abs.slice(-exp)}` : abs}`;
}

/** Minor units travel as decimal strings in JSON (BigInt doesn't serialize). */
export const MinorAmount = z.string().regex(/^\d{1,18}$/);
export const CurrencyCode = z.string().refine(isCurrency, 'unknown currency');

const Milestone = z.object({
  title: z.string().trim().min(2).max(200),
  deliverables: z.array(z.string().trim().min(1).max(500)).max(20),
  acceptanceCriteria: z.array(z.string().trim().min(1).max(500)).min(1).max(20),
  allocationMinor: MinorAmount,
  ruleIds: z.array(z.string().max(80)).max(20).optional(),
  taskIds: z.array(z.uuid()).max(20).optional(),
  public: z.boolean().optional(),
});
export const AgreementDraftBody = z.object({
  terms: z.string().trim().min(1).max(20_000),
  currency: CurrencyCode,
  totalMinor: MinorAmount,
  milestones: z.array(Milestone).min(1).max(30),
});
export const FundingInterestBody = z.object({
  funderOrgId: z.uuid(),
  projectSlug: z.string().regex(/^[a-z0-9-]{1,140}$/),
  notes: z.string().max(4000).optional(),
});
export const FundingApproveBody = z.object({
  party: z.enum(['FUNDER', 'OWNER']),
  version: z.number().int().min(1),
  contentHash: z.string().regex(/^[0-9a-f]{64}$/),
});
export const FundingDraftBody = z.object({ currency: CurrencyCode, totalMinor: MinorAmount });

export const MilestoneEvidenceBody = z.object({
  note: z.string().trim().min(1).max(8000),
  links: z.array(z.url({ protocol: /^https$/ }).max(500)).max(20),
  contributionIds: z.array(z.uuid()).max(50),
});
export const MilestoneReviewBody = z.object({
  decision: z.enum(['APPROVED', 'CHANGES_REQUESTED']),
  rationale: z.string().trim().min(10).max(4000),
});
export const DisbursementBody = z.object({
  amountMinor: MinorAmount,
  paidOn: z.coerce.date(),
  reference: z.string().trim().min(1).max(300),
});
export const DisbursementResponseBody = z.object({
  confirm: z.boolean(),
  note: z.string().trim().max(2000).optional(),
});

export const SponsorshipBody = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(10).max(2000),
});
export const SponsorBudgetBody = z.object({ currency: CurrencyCode, amountMinor: MinorAmount });
export const RewardProposeBody = z.object({
  source: z.enum(['AGREEMENT_RESERVE', 'OWNER_SPONSORED']),
  amountMinor: MinorAmount,
  currency: CurrencyCode,
  milestoneId: z.uuid().optional(),
  contributorUserId: z.uuid().optional(),
});
export const RewardActionBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('commit') }),
  z.object({ action: z.literal('record'), note: z.string().trim().min(1).max(2000) }),
  z.object({ action: z.literal('cancel'), reason: z.string().trim().min(10).max(2000) }),
]);
