/**
 * Cheap spam heuristics for short public text (P2.9). Returns reasons; empty = looks fine.
 * shortcut: rules of thumb only; add a classifier if moderation volume needs it.
 */
export function spamSignals(text: string | null | undefined): string[] {
  if (!text) return [];
  const out: string[] = [];
  const links = text.match(/https?:\/\//gi)?.length ?? 0;
  if (links > 3) out.push('too_many_links');
  let run = 1;
  for (let i = 1; i < text.length && run < 12; i++) run = text[i] === text[i - 1] ? run + 1 : 1;
  if (run >= 12) out.push('repeated_characters');
  const letters = text.replace(/[^a-z]/gi, '');
  if (letters.length >= 20 && letters === letters.toUpperCase()) out.push('all_caps');
  if (/\b(?:casino|viagra|crypto giveaway|free money|loan offer)\b/i.test(text)) out.push('spam_terms');
  return out;
}
