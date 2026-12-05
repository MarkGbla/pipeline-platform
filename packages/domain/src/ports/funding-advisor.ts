export type FundingContext = {
  projectName: string;
  currency: string;
  /** Display string, e.g. "10000.00 USD". The agent proposes weights, never amounts. */
  total: string;
  gaps: { ruleId: string; indicator: string; requirement: string; gaps: string[] }[];
  tasks: { id: string; title: string; state: string; ruleIds: string[] }[];
};

export type MilestoneSuggestion = {
  title: string;
  deliverables: string[];
  acceptanceCriteria: string[];
  /** Relative share of the total (1–100). The service turns weights into exact amounts. */
  weight: number;
  ruleIds: string[];
  taskIds: string[];
};

/** Implemented by the Funding Agent. Drafts only: people edit and approve; the AI never approves. */
export interface FundingAdvisor {
  draftMilestones(
    input: FundingContext & { proposalId: string; projectId: string },
    ctx: { correlationId?: string },
  ): Promise<MilestoneSuggestion[]>;
}

export type EvidenceReview = {
  recommendation: 'approve' | 'request_changes';
  rationale: string;
  criteria: { criterion: string; met: 'yes' | 'no' | 'unclear'; note: string }[];
};

/** Implemented by the Funding Agent. A recommendation for the human reviewer; never a decision. */
export interface EvidenceReviewer {
  reviewEvidence(
    input: {
      projectId: string;
      milestone: { title: string; deliverables: string[]; acceptanceCriteria: string[] };
      evidence: { note: string; links: string[]; contributions: { title: string; type: string }[] };
    },
    ctx: { correlationId?: string },
  ): Promise<EvidenceReview>;
}
