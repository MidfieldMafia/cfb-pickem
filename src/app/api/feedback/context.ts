import "server-only";
import { db } from "@/db";
import type { FeedbackReadRoute } from "@/lib/feedback/read-api";

/**
 * The real glue behind the Feedback routine's read-only route (#558): Neon and
 * `FEEDBACK_READ_KEY`, read per request so a rotated key needs no rebuild.
 */
export function feedbackReadRoute(): FeedbackReadRoute {
  return { db, key: () => process.env.FEEDBACK_READ_KEY };
}
