import { describe, expect, it } from 'vitest';
import { classifyPath, selectInventory } from './inventory';

describe('inventory', () => {
  it('classifies decisive files and excludes secrets, vendored and binary files', () => {
    expect(classifyPath('LICENSE')).toBe('license');
    expect(classifyPath('.github/workflows/ci.yml')).toBe('ci');
    for (const p of [
      '.env',
      'certs/tls.pem',
      'node_modules/x/package.json',
      'logo.png',
      'deep/nested/README.md',
    ])
      expect(classifyPath(p)).toBeNull();
  });
  it('applies caps with decisive files first and no lockfile content', () => {
    const entries = [
      ...Array.from({ length: 50 }, (_, i) => ({ path: `docs/p${i}.md`, sha: `${i}`, size: 1000 })),
      { path: 'LICENSE', sha: 'l', size: 10 },
      { path: 'pnpm-lock.yaml', sha: 'p', size: 10 },
    ];
    const picked = selectInventory(entries, {
      maxFiles: 10,
      maxContentFiles: 5,
      maxFileBytes: 1e6,
      maxContentBytes: 1e5,
      maxTotalContentBytes: 1e6,
    });
    expect(picked).toHaveLength(10);
    expect(picked[0]!.path).toBe('LICENSE');
    expect(picked.filter((p) => p.fetchContent)).toHaveLength(5);
    expect(selectInventory([{ path: 'pnpm-lock.yaml', sha: 'p', size: 10 }])[0]!.fetchContent).toBe(false);
  });
});
