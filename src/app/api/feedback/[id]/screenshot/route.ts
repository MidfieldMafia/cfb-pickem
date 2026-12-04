import { readFeedbackScreenshot } from "@/lib/feedback/read-api";
import { feedbackReadRoute } from "../../context";

/** A Feedback's screenshot as `image/jpeg`, for the Feedback routine. Bearer `FEEDBACK_READ_KEY`. */
export async function GET(request: Request, ctx: RouteContext<"/api/feedback/[id]/screenshot">) {
  return readFeedbackScreenshot(feedbackReadRoute(), request, await ctx.params);
}
