import { describe, expect, it } from 'vitest';
import { SDG_COLORS, sdgInk } from './sdg';

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe('SDG tile ink', () => {
  it('meets WCAG AA (4.5:1) for small text on every goal colour', () => {
    for (const [goal, bg] of Object.entries(SDG_COLORS))
      expect(ratio(bg, sdgInk(bg)), `goal ${goal}`).toBeGreaterThanOrEqual(4.5);
  });
});
