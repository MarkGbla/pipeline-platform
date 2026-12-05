import { v1_1_7 } from './v1_1_7';
import type { StandardVersion } from './types';

export * from './types';

export const STANDARD_VERSIONS: Record<string, StandardVersion> = { '1.1.7': v1_1_7 };
export const CURRENT_STANDARD = v1_1_7;

export const getStandard = (version: string): StandardVersion => {
  const s = STANDARD_VERSIONS[version];
  if (!s) throw new Error(`unknown DPG standard version ${version}`);
  return s;
};
export * from './impact';
