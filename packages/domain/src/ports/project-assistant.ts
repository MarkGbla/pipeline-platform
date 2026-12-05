/** What the assistant may cite. Every ref in an answer must be one of these ids, or it is dropped. */
export type AssistantContext = {
  projectName: string;
  readiness: number | null;
  rules: { ruleId: string; indicator: string; status: string; findings: string | null; gaps: string[] }[];
  tasks: { id: string; title: string; state: string; ruleIds: string[] }[];
};

export type AssistantAnswer = {
  facts: { text: string; refs: string[] }[];
  recommendations: string[];
  proposedTasks: { title: string; description: string; ruleId?: string }[];
};

/** Implemented by the Project Assistant agent. Advisory only: it never changes results or tasks by itself. */
export interface ProjectAssistant {
  answer(
    input: {
      projectId: string;
      question: string;
      history: { role: 'USER' | 'ASSISTANT'; text: string }[];
      context: AssistantContext;
    },
    ctx: { correlationId?: string },
  ): Promise<AssistantAnswer>;
}
