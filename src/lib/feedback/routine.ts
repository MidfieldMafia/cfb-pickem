/**
 * Starting the Feedback routine (#559, trigger research on #508): once a
 * member's Feedback is saved, the send form fires the routine's API trigger
 * in `after()`, with only `Feedback #<id>` as its text. The run reads the
 * Feedback itself through `/api/feedback`.
 *
 * Never retried: the fire URL has no idempotency key, so a retry could start
 * two runs. A failed fire is logged and swallowed, since the member's send has
 * already succeeded and the routine's sweep picks up a Feedback it missed.
 */
import "server-only";

/** Any version from `2023-06-01` on behaves the same; this is the one the API reference shows. */
export const ROUTINE_API_VERSION = "2026-10-21";

export interface RoutineFire {
  /** The routine's Fire URL, `https://api.anthropic.com/v1/claude_code/routines/trig_…/fire`. */
  url: string;
  /** The API trigger's bearer token, which can only start this one routine. */
  token: string;
  fetch: typeof fetch;
}

/**
 * `FEEDBACK_ROUTINE_FIRE_URL` and `FEEDBACK_ROUTINE_TOKEN`, or null when
 * either is unset. Both are set in Production only, so previews and
 * `next dev` never fire.
 */
export function routineFireFromEnv(env: Record<string, string | undefined> = process.env): RoutineFire | null {
  const url = env.FEEDBACK_ROUTINE_FIRE_URL?.trim();
  const token = env.FEEDBACK_ROUTINE_TOKEN?.trim();
  if (!url || !token) return null;
  return { url, token, fetch };
}

/** Fires the routine once for Feedback `id`. Never throws and never retries. */
export async function fireFeedbackRoutine(routine: RoutineFire, id: number): Promise<void> {
  const text = `Feedback #${id}`;
  try {
    const response = await routine.fetch(routine.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${routine.token}`,
        "anthropic-version": ROUTINE_API_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });
    if (response.status !== 200) console.warn(`Feedback routine not fired for ${text}: HTTP ${response.status}`);
  } catch (error) {
    console.warn(`Feedback routine not fired for ${text}:`, error instanceof Error ? error.message : error);
  }
}
