// Compares the vendored DPG Standard with upstream and prints a migration checklist.
// Usage: pnpm --filter @pipeline/dpg-standard check-upstream [ref]   (default ref: main)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'DPGAlliance/DPG-Standard';
const root = join(import.meta.dirname, '..', 'upstream');
const current = readdirSync(root).sort().at(-1)!;
const source = JSON.parse(readFileSync(join(root, current, 'SOURCE.json'), 'utf8')) as {
  commit: string;
  files: string[];
};
const ref = process.argv[2] ?? 'main';

const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${ref}`, {
  headers: { accept: 'application/vnd.github+json' },
});
if (!res.ok) throw new Error(`GitHub API ${res.status} for ${ref}`);
const sha = ((await res.json()) as { sha: string }).sha;
if (sha === source.commit) {
  console.log(`Up to date: vendored ${current} is ${REPO}@${sha.slice(0, 7)}.`);
  process.exit(0);
}

console.log(
  `# DPG Standard update: ${current} (${source.commit.slice(0, 7)}) → ${ref} (${sha.slice(0, 7)})\n`,
);
let changed = 0;
for (const file of source.files) {
  const raw = await fetch(`https://raw.githubusercontent.com/${REPO}/${sha}/${file}`);
  if (!raw.ok) {
    console.log(`- [ ] ${file}: missing upstream (${raw.status}); check whether it moved.`);
    changed++;
    continue;
  }
  const next = (await raw.text()).split('\n');
  const prev = readFileSync(join(root, current, file), 'utf8').split('\n');
  const prevSet = new Set(prev);
  const nextSet = new Set(next);
  // shortcut: line-set diff, not a real LCS diff; good enough to spot changed requirements and questions.
  const added = next.filter((l) => l.trim() && !prevSet.has(l));
  const removed = prev.filter((l) => l.trim() && !nextSet.has(l));
  if (!added.length && !removed.length) continue;
  changed++;
  console.log(`## ${file}\n`);
  for (const l of removed) console.log(`- ${l.trim().slice(0, 200)}`);
  for (const l of added) console.log(`+ ${l.trim().slice(0, 200)}`);
  console.log();
}
if (!changed) {
  console.log('Tracked files are unchanged; bump SOURCE.json commit only.');
  process.exit(0);
}
console.log(`## Migration checklist

- [ ] Copy the changed files into upstream/<new-version>/ with a new SOURCE.json (commit ${sha}).
- [ ] Create src/v<new_version>/ from the current version; update indicator text, rules and questions to match.
- [ ] For every changed requirement: decide whether existing rules still hold, and record rule ids that changed meaning.
- [ ] For every changed question: map it to evidence sources and rules (the catalog tests enforce this).
- [ ] Register the version in STANDARD_VERSIONS; keep the old one so stored assessments stay explainable.
- [ ] Plan reassessment of projects assessed under the old version (P1.9).
- [ ] Keep ATTRIBUTION.md accurate (CC BY-SA 4.0).`);
process.exitCode = 2; // non-zero so CI or a scheduled job can flag drift
