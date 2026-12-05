import { describe, expect, it } from 'vitest';
import { matchTask } from './matching';

const profile = {
  skills: ['typescript'],
  interests: ['docs'],
  sdgInterests: [4],
  experience: 'NEW' as const,
  availabilityHours: 3,
};

describe('task matching', () => {
  it('scores skill, SDG and interest overlap and explains why', () => {
    const m = matchTask(
      profile,
      { title: 'Improve docs', labels: [], skills: ['typescript', 'go'], complexity: 1, sdgs: [4, 6] },
      (s) => (s === 'typescript' ? 'TypeScript' : s),
    );
    expect(m.score).toBe(3 + 2 + 1 + 1);
    expect(m.explanation).toBe('Matched because: TypeScript, SDG 4 interest, docs, good first task');
  });
  it('steers newcomers with little time away from large tasks', () => {
    const m = matchTask(profile, {
      title: 'Rewrite sync',
      labels: [],
      skills: ['typescript'],
      complexity: 5,
      sdgs: [],
    });
    expect(m.score).toBe(3 - 2 - 1);
  });
  it('gives no explanation without overlap', () => {
    expect(matchTask(profile, { title: 'x', labels: [], skills: [], complexity: null, sdgs: [] })).toEqual({
      score: 0,
      reasons: [],
      explanation: null,
    });
  });
});
