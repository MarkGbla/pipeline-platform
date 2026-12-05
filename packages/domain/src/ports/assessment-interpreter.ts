import type { AssessmentInput, AssessmentStatus } from '../assessment/types';

export type InterpretedRule = {
  ruleId: string;
  status: AssessmentStatus;
  confidence: 'low' | 'medium' | 'high';
  findings: string;
  evidenceRefs: string[];
  gaps: string[];
  actions: string[];
};

/** Implemented by the Compliance Agent. Reads evidence for ai_interpretation rules and must cite refs. */
export interface AssessmentInterpreter {
  interpret(
    input: {
      projectId: string;
      rules: { id: string; evidence: string[]; guidance: string }[];
      data: AssessmentInput;
      /** Refs the agent may cite. */
      refs: string[];
    },
    ctx: { correlationId?: string; runId: string },
  ): Promise<InterpretedRule[]>;
}
