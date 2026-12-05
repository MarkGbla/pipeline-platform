import { CURRENT_STANDARD, type Rule } from '@pipeline/dpg-standard';
import { describe, expect, it } from 'vitest';
import { CHECKS } from './checks';
import { aggregate, aggregateIndicator, readiness, sanitizeAiOutcome, type ScoredRule } from './engine';
import { detectSpdx } from './spdx';
import type { AssessmentInput } from './types';

const rule = (id: string, indicator: string, mandatory = true) => ({ id, indicator, mandatory }) as Rule;

describe('assessment engine', () => {
  it('readiness = round(100 × met / 9)', () => {
    expect([0, 7, 9].map(readiness)).toEqual([0, 78, 100]);
  });

  it('an indicator is MET only when every applicable mandatory rule is MET', () => {
    const s = (status: ScoredRule['status'], applicable = true, mandatory = true): ScoredRule => ({
      rule: rule('I1.x', '1', mandatory),
      applicable,
      status,
    });
    expect(aggregateIndicator([s('MET'), s('NOT_MET', false), s('NOT_MET', true, false)])).toBe('MET');
    expect(aggregateIndicator([s('MET'), s('HUMAN_VERIFICATION_REQUIRED')])).toBe(
      'HUMAN_VERIFICATION_REQUIRED',
    );
    expect(aggregateIndicator([s('MET'), s('NOT_MET')])).toBe('PARTIAL');
  });

  it('indicator 9 is blocked by an open sub-check, and partial never counts', () => {
    const scored: ScoredRule[] = CURRENT_STANDARD.rules.map((r) => ({
      rule: r,
      applicable: true,
      status: r.id.startsWith('I9c') ? 'NOT_MET' : 'MET',
    }));
    const agg = aggregate(CURRENT_STANDARD, scored);
    expect(agg.indicators.find((i) => i.indicator === '9')!.status).toBe('PARTIAL');
    expect(agg.metCount).toBe(8);
    expect(agg.readiness).toBe(89);
  });

  it('an AI claim without valid evidence is not met', () => {
    const catalog = new Map([
      [
        'repo:README.md',
        { ref: 'repo:README.md', sourceType: 'REPO_FILE' as const, visibility: 'PUBLIC' as const },
      ],
    ]);
    const ai = { confidence: 'high' as const, findings: 'x', gaps: [], actions: [] };
    expect(
      sanitizeAiOutcome({ ...ai, status: 'MET', evidenceRefs: ['repo:made-up.md'] }, catalog).status,
    ).toBe('HUMAN_VERIFICATION_REQUIRED');
    expect(sanitizeAiOutcome({ ...ai, status: 'PARTIAL', evidenceRefs: [] }, catalog).status).toBe('NOT_MET');
    expect(
      sanitizeAiOutcome({ ...ai, status: 'MET', evidenceRefs: ['repo:README.md'] }, catalog).status,
    ).toBe('MET');
  });

  it('detects licenses and checks deterministically', () => {
    expect(detectSpdx('SPDX-License-Identifier: GPL-3.0-or-later')).toBe('GPL-3.0');
    expect(detectSpdx('Permission is hereby granted, free of charge, to any person obtaining a copy')).toBe(
      'MIT',
    );
    expect(detectSpdx('All rights reserved.')).toBeNull();
    const input = (files: AssessmentInput['repo']): AssessmentInput => ({
      project: {
        category: 'OPEN_SOFTWARE',
        summary: null,
        problem: null,
        intendedUsers: null,
        license: null,
        sdgs: [],
      },
      repo: files,
      answers: [],
    });
    const withLicense = input({
      fullName: 'o/r',
      commitSha: 'c1',
      files: [
        { path: 'LICENSE', sha: 's', classification: 'license', content: 'Apache License, Version 2.0' },
      ],
    });
    expect(CHECKS['I2.license_approved']!(withLicense).status).toBe('MET');
    expect(
      CHECKS['I2.license_file_present']!(input({ fullName: 'o/r', commitSha: 'c2', files: [] })).status,
    ).toBe('NOT_MET');
    expect(CHECKS['I2.license_approved']!(withLicense)).toEqual(CHECKS['I2.license_approved']!(withLicense));
  });
});
