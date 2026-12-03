import { readOneFeedback } from "@/lib/feedback/read-api";
import { feedbackReadRoute } from "../context";

/** One Feedback, without who sent it, for the Feedback routine. Bearer `FEEDBACK_READ_KEY`. */
export async function GET(request: Request, ctx: RouteContext<"/api/feedback/[id]">) {
  return readOneFeedback(feedbackReadRoute(), request, await ctx.params);
}
