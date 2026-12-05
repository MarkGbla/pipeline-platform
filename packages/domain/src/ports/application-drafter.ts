/** Implemented by the Application Agent: drafts long answers from verified evidence, citing it. */
export interface ApplicationDrafter {
  draft(
    input: {
      projectId: string;
      questions: { id: string; text: string; help?: string }[];
      evidence: { ref: string; label: string; text: string }[];
    },
    ctx: { correlationId?: string },
  ): Promise<{ questionId: string; value: string; refs: string[] }[]>;
}
