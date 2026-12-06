import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import m from '../../messages/en.json';

/** P4.2: the PRD's mandatory labels. Changing this copy must keep the meaning. */
describe('mandatory labels', () => {
  it('AI output is labelled as AI', () => {
    expect(m.Assistant.disclaimerShort).toMatch(/AI-generated/);
    expect(m.Assistant.aiLabel).toMatch(/AI-generated/);
    expect(m.Milestones.aiLabel).toMatch(/AI/);
    expect(m.Admin.screeningTitle).toMatch(/AI/);
    expect(m.Application.state.AI_DRAFT).toBeTruthy();
  });

  it('internal readiness is never presented as official recognition', () => {
    expect(m.Readiness.label).toMatch(/not DPG certification/i);
    expect(m.Admin.approveNote).toMatch(/not DPG recognition/i);
    expect(m.Public.recognized).toMatch(/registry entry checked/i);
    // The readiness meter always renders the label, compact or not.
    expect(readFileSync(join(__dirname, '../components/readiness.tsx'), 'utf8')).toMatch(
      /\{t\('label'\)\}\s*<\/p>\s*<\/div>\s*\);/,
    );
  });

  it('commitments are never presented as payments', () => {
    expect(m.Rewards.label).toMatch(/not payments/i);
    expect(m.Milestones.help).toMatch(/outside Pipeline/i);
    expect(m.Application.intro).toMatch(/never submits/i);
  });
});
