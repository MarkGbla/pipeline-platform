import { z } from 'zod';

export const SdgDto = z.object({ id: z.number().int(), code: z.string(), title: z.string() });
export type SdgDto = z.infer<typeof SdgDto>;
export const SdgListResponse = z.object({ items: z.array(SdgDto) });
export type SdgListResponse = z.infer<typeof SdgListResponse>;
