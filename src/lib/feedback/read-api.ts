/**
 * The Feedback routine's way in (#558, #509): read-only `GET`s under
 * `/api/feedback/` for one Feedback, the open list and a screenshot. The
 * routine's cloud has no app secrets and no database, so it reads over HTTP
 * with `Authorization: Bearer <FEEDBACK_READ_KEY>`.
 *
 * Whatever this answers is quoted into the public repo, where the sender is
 * "a member": no answer carries a member id, name or photo.
 *
 * Without the variable every handler answers 404, so a preview or `next dev`
 * shows nothing is here; a missing or wrong bearer answers 401.
 */
import "server-only";
import { timingSafeEqual } from "node:crypto";
import { asc, eq, isNull } from "drizzle-orm";
import { feedback, feedbackScreenshots, type FeedbackKind } from "@/db/schema";
import type { Db } from "@/db/types";

export interface FeedbackReadRoute {
  /** Called only once the bearer has passed. */
  db: () => Db;
  /** `FEEDBACK_READ_KEY`, or undefined when it is not set. */
  key: () => string | undefined;
}

const NO_STORE = "private, no-store";

/** Null when the bearer matches the key, else the refusal to answer with. */
function refusal(route: FeedbackReadRoute, request: Request): Response | null {
  const key = route.key();
  if (!key) return empty(404);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${key}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return empty(401);
  return null;
}

function empty(status: number): Response {
  return new Response(null, { status, headers: { "Cache-Control": NO_STORE } });
}

/** One Feedback as the routine reads it: never who sent it. */
export interface FeedbackRecord {
  id: number;
  kind: FeedbackKind;
  text: string;
  userAgent: string;
  createdAt: Date;
  doneAt: Date | null;
  hasScreenshot: boolean;
}

/** The columns a record is read from, chosen one by one so a member column can never ride along. */
function selectRecords(db: Db) {
  return db
    .select({
      id: feedback.id,
      kind: feedback.kind,
      text: feedback.text,
      userAgent: feedback.userAgent,
      createdAt: feedback.createdAt,
      doneAt: feedback.doneAt,
      screenshot: feedbackScreenshots.feedbackId,
    })
    .from(feedback)
    .leftJoin(feedbackScreenshots, eq(feedbackScreenshots.feedbackId, feedback.id))
    .$dynamic();
}

function toRecord({ screenshot, ...row }: { screenshot: number | null } & Omit<FeedbackRecord, "hasScreenshot">): FeedbackRecord {
  return { ...row, hasScreenshot: screenshot !== null };
}

/** A Feedback id from the URL, or null when it cannot be one. */
function feedbackId(param: string): number | null {
  const id = Number(param);
  return /^[1-9][0-9]*$/.test(param) && Number.isSafeInteger(id) ? id : null;
}

function json(body: unknown): Response {
  return Response.json(body, { headers: { "Cache-Control": NO_STORE } });
}

/** `GET /api/feedback/<id>`: that Feedback, or 404. */
export async function readOneFeedback(route: FeedbackReadRoute, request: Request, params: { id: string }): Promise<Response> {
  const refused = refusal(route, request);
  if (refused) return refused;
  const id = feedbackId(params.id);
  if (id === null) return empty(404);
  const [row] = await selectRecords(route.db()).where(eq(feedback.id, id));
  return row ? json(toRecord(row)) : empty(404);
}

/**
 * `GET /api/feedback`: every Feedback not yet Done, oldest first, for the
 * weekly sweep. The sweep leaves out the ones already cited on GitHub itself.
 */
export async function readOpenFeedback(route: FeedbackReadRoute, request: Request): Promise<Response> {
  const refused = refusal(route, request);
  if (refused) return refused;
  const rows = await selectRecords(route.db())
    .where(isNull(feedback.doneAt))
    .orderBy(asc(feedback.createdAt), asc(feedback.id));
  return json(rows.map(toRecord));
}

/** `GET /api/feedback/<id>/screenshot`: the JPEG, or 404 when that Feedback has none. */
export async function readFeedbackScreenshot(
  route: FeedbackReadRoute,
  request: Request,
  params: { id: string },
): Promise<Response> {
  const refused = refusal(route, request);
  if (refused) return refused;
  const id = feedbackId(params.id);
  if (id === null) return empty(404);
  const row = await route.db().query.feedbackScreenshots.findFirst({ where: eq(feedbackScreenshots.feedbackId, id) });
  if (!row) return empty(404);
  const bytes = Buffer.from(row.bytes, "base64");
  return new Response(bytes, {
    headers: { "Content-Type": "image/jpeg", "Content-Length": String(bytes.length), "Cache-Control": NO_STORE },
  });
}
