import type { StandardVersion } from './types';

// '*'-only globs match greedily left to right (no backtracking needed), so this stays linear in the segment.
const segMatch = (pat: string, seg: string) => {
  const parts = pat.split('*');
  if (parts.length === 1) return pat === seg;
  const first = parts[0]!;
  const last = parts.at(-1)!;
  if (seg.length < first.length + last.length || !seg.startsWith(first) || !seg.endsWith(last)) return false;
  let at = first.length;
  const end = seg.length - last.length;
  for (const mid of parts.slice(1, -1)) {
    const i = seg.indexOf(mid, at);
    if (i < 0 || i + mid.length > end) return false;
    at = i + mid.length;
  }
  return true;
};
const globMatch = (pat: string[], path: string[], i = 0, j = 0): boolean => {
  if (i === pat.length) return j === path.length;
  if (pat[i] === '**') {
    for (let k = j; k <= path.length; k++) if (globMatch(pat, path, i + 1, k)) return true;
    return false;
  }
  return j < path.length && segMatch(pat[i]!, path[j]!) && globMatch(pat, path, i + 1, j + 1);
};

export const pathMatches = (glob: string, path: string) =>
  globMatch(glob.toLowerCase().split('/'), path.toLowerCase().split('/'));

/** Rule ids affected by a set of changed paths (empty = nothing to reassess). */
export function impactedRules(standard: StandardVersion, paths: Iterable<string>): string[] {
  const out = new Set<string>();
  for (const path of paths)
    for (const entry of standard.impact)
      if (entry.paths.some((g) => pathMatches(g, path))) entry.rules.forEach((r) => out.add(r));
  return standard.rules.filter((r) => out.has(r.id)).map((r) => r.id);
}
