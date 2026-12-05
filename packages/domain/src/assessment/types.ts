export const ASSESSMENT_STATUSES = [
  'NOT_ASSESSED',
  'NOT_MET',
  'PARTIAL',
  'MET',
  'HUMAN_VERIFICATION_REQUIRED',
] as const;
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

/** A piece of evidence a rule can cite. `ref` is stable across runs: repo:<path>, form:<field>, answer:<question>. */
export type EvidenceRef = {
  ref: string;
  sourceType: 'REPO_FILE' | 'ATTESTATION' | 'PROJECT_PROFILE';
  path?: string;
  sha?: string;
  commitSha?: string;
  lineStart?: number;
  lineEnd?: number;
  excerpt?: string;
  visibility: 'PUBLIC' | 'PRIVATE';
};

export type RuleOutcome = {
  status: AssessmentStatus;
  confidence?: 'low' | 'medium' | 'high';
  findings?: string;
  gaps: string[];
  actions: string[];
  evidence: EvidenceRef[];
};

export type RepoFile = { path: string; sha: string; classification: string; content: string | null };

export type AssessmentInput = {
  project: {
    category: string | null;
    summary: string | null;
    problem: string | null;
    intendedUsers: string | null;
    license: string | null;
    sdgs: { sdgId: number; rationale: string | null }[];
  };
  repo: { fullName: string; commitSha: string; files: RepoFile[] } | null;
  answers: { questionId: string; value: unknown; verified: boolean }[];
};
