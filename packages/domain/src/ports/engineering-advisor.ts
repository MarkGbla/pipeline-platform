/** A gap the Engineering Agent turns into guidance. Requirement text and evidence come from the standard, not the AI. */
export type GapDraft = {
  ruleId: string;
  requirement: string;
  guidance: string;
  evidenceNeeded: string[];
  gaps: string[];
};

export type EngineeringAdvice = {
  ruleId: string;
  title: string;
  description: string;
  proposedChange: string;
  affectedFiles: string[];
  acceptanceCriteria: string[];
  skills: string[];
  complexity: number;
};

/** Implemented by the Engineering Agent. Advisory text only: it never changes assessment results. */
export interface EngineeringAdvisor {
  advise(
    input: { projectId: string; summary: string; files: string[]; gaps: GapDraft[] },
    ctx: { correlationId?: string },
  ): Promise<EngineeringAdvice[]>;
}
