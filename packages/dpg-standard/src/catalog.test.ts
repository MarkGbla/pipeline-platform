import { describe, expect, it } from 'vitest';
import { CURRENT_STANDARD, STANDARD_VERSIONS } from './index';

describe.each(Object.values(STANDARD_VERSIONS))('DPG standard $version', (s) => {
  const ruleIds = new Set(s.rules.map((r) => r.id));
  const questionIds = new Set(s.questions.map((q) => q.id));

  it('covers indicators 1–9 and 9a–9c', () => {
    expect(s.indicators.map((i) => i.id)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '9a',
      '9b',
      '9c',
    ]);
  });

  it('gives every indicator at least one mandatory rule', () => {
    for (const i of s.indicators)
      expect(
        s.rules.some((r) => r.indicator === i.id && r.mandatory),
        `indicator ${i.id}`,
      ).toBe(true);
  });

  it('has unique ids and rules named after their indicator', () => {
    expect(ruleIds.size).toBe(s.rules.length);
    expect(questionIds.size).toBe(s.questions.length);
    for (const r of s.rules) expect(r.id.split('.')[0]).toBe(`I${r.indicator}`);
  });

  it('maps every question to an evidence source or owner input, and only to known rules', () => {
    for (const q of s.questions) {
      expect(q.sources.length, q.id).toBeGreaterThan(0);
      for (const r of q.rules) expect(ruleIds.has(r), `${q.id} → ${r}`).toBe(true);
    }
  });

  it('only conditions on questions that exist and on their declared options', () => {
    const byId = new Map(s.questions.map((q) => [q.id, q]));
    const conds = [
      ...s.rules.flatMap((r) => (r.applicableWhen?.answer ? [[r.id, r.applicableWhen.answer] as const] : [])),
      ...s.questions.flatMap((q) => (q.askedWhen ? [[q.id, q.askedWhen] as const] : [])),
    ];
    for (const [who, c] of conds) {
      const target = byId.get(c.question);
      expect(target, `${who} → ${c.question}`).toBeDefined();
      for (const v of c.in) expect(target!.options ?? [], `${who}: ${v}`).toContain(v);
    }
  });

  it('lets every indicator rule be drafted from some question', () => {
    const referenced = new Set(s.questions.flatMap((q) => q.rules));
    for (const r of s.rules) expect(referenced.has(r.id), r.id).toBe(true);
  });
});

it('pins the current version to an upstream commit', () => {
  expect(CURRENT_STANDARD.upstreamCommit).toMatch(/^[0-9a-f]{40}$/);
});
