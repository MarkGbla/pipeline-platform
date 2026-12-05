/** One recommended task and the deterministic reasons it matched. */
export type MatchToExplain = {
  taskId: string;
  title: string;
  project: string;
  skills: string[];
  reasons: string[];
};

/**
 * Implemented by the Community Agent (P2.6). Writes one short, friendly sentence per match from the profile and the
 * deterministic reasons. Advisory text only: it never changes scores, order or who sees a task.
 */
export interface MatchExplainer {
  explain(
    input: {
      profile: { skills: string[]; interests: string[]; sdgInterests: number[]; experience: string | null };
      matches: MatchToExplain[];
    },
    ctx: { correlationId?: string },
  ): Promise<{ taskId: string; text: string }[]>;
}
