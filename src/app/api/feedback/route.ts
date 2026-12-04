import { readOpenFeedback } from "@/lib/feedback/read-api";
import { feedbackReadRoute } from "./context";

/** Every Feedback not yet Done, oldest first, for the Feedback routine's sweep. Bearer `FEEDBACK_READ_KEY`. */
export async function GET(request: Request) {
  return readOpenFeedback(feedbackReadRoute(), request);
}
