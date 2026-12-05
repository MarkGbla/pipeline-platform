import { StandardVersion } from '../types';
import { impact } from './impact';
import { indicators } from './indicators';
import { questions } from './questions';
import { rules } from './rules';

/** DPG Standard 1.1.7 (DPGAlliance/DPG-Standard@11d578e). Parsed at load so a bad edit fails fast. */
export const v1_1_7: StandardVersion = StandardVersion.parse({
  version: '1.1.7',
  upstreamCommit: '11d578e4f894dd33ec0161fdf431e6aeb2df147d',
  indicators,
  rules,
  questions,
  impact,
});
