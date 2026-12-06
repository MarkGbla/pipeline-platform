import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ADMIN_NAMESPACES, CLIENT_NAMESPACES } from './client-namespaces';

const SRC = new URL('..', import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

describe('client messages', () => {
  it('ships every namespace that client code or shared helpers read, admin-only ones only to the console', () => {
    const used = new Set<string>();
    const admin = new Set<string>();
    for (const file of walk(SRC)) {
      const s = readFileSync(file, 'utf8');
      const client = /^\s*['"]use client['"]/.test(s);
      // Files without the directive outside app/ (components, lib) may be rendered by client components.
      if (!client && file.includes(`${SRC}app/`)) continue;
      for (const m of s.matchAll(/useTranslations\(([^)]*)\)/g)) {
        const arg = m[1]!.trim();
        expect(arg, `${file}: use a literal namespace so it can be shipped`).toMatch(/^['"][\w.]+['"]$/);
        (file.includes(`${SRC}app/admin/`) ? admin : used).add(arg.slice(1, -1).split('.')[0]!);
      }
    }
    const site: readonly string[] = CLIENT_NAMESPACES;
    const console: readonly string[] = [...CLIENT_NAMESPACES, ...ADMIN_NAMESPACES];
    expect(
      [...used].filter((n) => !site.includes(n)),
      'missing from CLIENT_NAMESPACES',
    ).toEqual([]);
    expect(
      [...admin].filter((n) => !console.includes(n)),
      'missing from ADMIN_NAMESPACES',
    ).toEqual([]);
  });
});
