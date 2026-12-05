import { describe, expect, it } from 'vitest';
import { CURRENT_STANDARD as s, impactedRules, pathMatches } from './index';

describe('path → rule impact map', () => {
  it('references only rules that exist', () => {
    const ids = new Set(s.rules.map((r) => r.id));
    expect(s.impact.flatMap((e) => e.rules).filter((r) => !ids.has(r))).toEqual([]);
  });
  it('matches globs per segment, case-insensitively', () => {
    expect(pathMatches('LICENSE*', 'license.md')).toBe(true);
    expect(pathMatches('LICENSE*', 'src/LICENSE')).toBe(false);
    expect(pathMatches('docs/**', 'docs/a/b.md')).toBe(true);
    expect(pathMatches('**/package.json', 'package.json')).toBe(true);
    expect(pathMatches('**/package.json', 'apps/web/package.json')).toBe(true);
    expect(pathMatches('**/*privacy*', 'PRIVACY.md')).toBe(true);
    expect(pathMatches('**/*compose*.yml', 'docker-compose.yml')).toBe(true);
    expect(pathMatches('**/*compose*.yml', 'compose.yaml')).toBe(false);
  });
  it('maps a license change to indicator 2 and ignores unrelated source changes', () => {
    expect(impactedRules(s, ['LICENSE'])).toEqual(
      expect.arrayContaining(['I2.license_file_present', 'I2.license_approved']),
    );
    expect(impactedRules(s, ['src/index.ts', 'apps/web/page.tsx'])).toEqual([]);
  });
  it('stays fast on long adversarial paths', () => {
    const path = Array.from({ length: 200 }, () => 'a').join('/');
    const t = performance.now();
    impactedRules(s, [path]);
    expect(performance.now() - t).toBeLessThan(200);
  });
});
