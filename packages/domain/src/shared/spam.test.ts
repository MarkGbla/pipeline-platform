import { describe, expect, it } from 'vitest';
import { spamSignals } from './spam';

describe('spam heuristics', () => {
  it('flags obvious spam and passes normal text', () => {
    expect(spamSignals('Maps water points for rural clinics')).toEqual([]);
    expect(spamSignals('BUY NOW BEST OFFER CLICK HERE TODAY')).toContain('all_caps');
    expect(spamSignals('wow!!!!!!!!!!!!!!')).toContain('repeated_characters');
    expect(spamSignals('https://a https://b https://c https://d')).toContain('too_many_links');
    expect(spamSignals('Free money casino')).toContain('spam_terms');
  });
});
