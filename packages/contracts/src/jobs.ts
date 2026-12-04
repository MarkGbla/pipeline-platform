import { z } from 'zod';

export const JobIdParams = z.object({ id: z.uuid() });
export const SummaryRequestBody = z.object({ text: z.string().min(1).max(20_000) });
export const JobReviewBody = z.object({ approved: z.boolean() });
export const JobAccepted = z.object({ jobId: z.uuid() });
export type JobAccepted = z.infer<typeof JobAccepted>;
