import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** P3.8 / PRD: Pipeline prepares applications; it never talks to the DPGA. No client may target its domains. */
const ROOT = join(__dirname, '..', '..', '..');
const DPGA = /digitalpublicgoods\.net|dpgalliance\.org|api\.digitalpublicgoods/i;
// The one place that names the portal: a link for people and a URL comparison, no network call.
const ALLOWED = new Set(['packages/domain/src/application/external.service.ts']);
const SKIP = new Set(['node_modules', '.next', 'dist', 'generated', '.turbo', 'coverage']);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    if (SKIP.has(f)) return [];
    const p = join(dir, f);
    return statSync(p).isDirectory()
      ? files(p)
      : /\.(ts|tsx|js|mjs)$/.test(p) && !/\.test\.tsx?$/.test(p)
        ? [p]
        : [];
  });
}

describe('no outbound DPGA integration', () => {
  it('no source file outside the allowlist names a DPGA domain', () => {
    const hits = ['apps', 'packages']
      .flatMap((d) => files(join(ROOT, d)))
      .filter((f) => DPGA.test(readFileSync(f, 'utf8')))
      .map((f) => relative(ROOT, f));
    expect(hits.filter((f) => !ALLOWED.has(f))).toEqual([]);
  });

  it('the allowed file never makes a network call', () => {
    for (const f of ALLOWED)
      expect(readFileSync(join(ROOT, f), 'utf8')).not.toMatch(
        /\bfetch\(|axios|undici|https?\.request|XMLHttpRequest/,
      );
  });
});
