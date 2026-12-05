/** What matching needs from a profile and a task. */
export type MatchProfile = {
  skills: string[];
  interests: string[];
  sdgInterests: number[];
  experience: 'NEW' | 'SOME' | 'EXPERIENCED' | null;
  availabilityHours: number | null;
};
export type MatchTask = {
  title: string;
  labels: string[];
  skills: string[];
  complexity: number | null;
  sdgs: number[];
};

/**
 * Deterministic match score (P2.6) with the reasons behind it. Used to order "Recommended for you"; never used to
 * rank people (no hiring or merit use). Weights: skill 3, SDG interest 2, interest keyword 1, fit ±1–2.
 */
export function matchTask(p: MatchProfile, t: MatchTask, skillName: (slug: string) => string = (s) => s) {
  const reasons: string[] = [];
  let score = 0;
  const skills = t.skills.filter((s) => p.skills.includes(s));
  score += 3 * skills.length;
  reasons.push(...skills.map(skillName));
  const sdgs = t.sdgs.filter((s) => p.sdgInterests.includes(s));
  score += 2 * sdgs.length;
  reasons.push(...sdgs.map((s) => `SDG ${s} interest`));
  const text = `${t.title} ${t.labels.join(' ')}`.toLowerCase();
  const interests = p.interests.filter((i) => i.length > 2 && text.includes(i.toLowerCase()));
  score += interests.length;
  reasons.push(...interests);
  const c = t.complexity;
  if (c !== null) {
    if (p.experience === 'NEW' && c <= 2) {
      score += 1;
      reasons.push('good first task');
    }
    if (p.experience === 'NEW' && c >= 4) score -= 2;
    if (p.experience === 'EXPERIENCED' && c >= 3) score += 1;
    if (p.availabilityHours !== null && p.availabilityHours < 5 && c >= 4) score -= 1;
  }
  return { score, reasons, explanation: reasons.length ? `Matched because: ${reasons.join(', ')}` : null };
}
