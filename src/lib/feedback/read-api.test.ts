/**
 * The Feedback routine's read-only route (#558): one Feedback, the open list
 * and a screenshot, over `Authorization: Bearer <FEEDBACK_READ_KEY>`. What it
 * answers is quoted into a public repo, so no answer may name the member.
 */
import { describe, expect, test } from "vitest";
import type { Member } from "@/db/schema";
import type { Db } from "@/db/types";
import { jpeg } from "@/test/photo";
import { setFeedbackDone } from "./feedback";
import { seedWeek2, THURSDAY } from "@/test/week-2";
import { readFeedbackScreenshot, readOneFeedback, readOpenFeedback, type FeedbackReadRoute } from "./read-api";
import { sendFromForm } from "./route";

const KEY = "s3cret-read-key";
const PHONE = "TestPhone/1.0";
const SHOT = { width: 739, height: 1600 };

function request(authorization?: string): Request {
  return new Request("https://slate.example/api/feedback", {
    headers: authorization === undefined ? {} : { Authorization: authorization },
  });
}

const withKey = () => request(`Bearer ${KEY}`);

/** The route as the app builds it, with the variable set to `key`. A null `db` fails the test if it is reached. */
function routeFor(db: Db | null, key: string | undefined): FeedbackReadRoute {
  return {
    db: () => {
      if (!db) throw new Error("the database was reached");
      return db;
    },
    key: () => key,
  };
}

type Fields = { kind?: string; text?: string; screenshot?: Uint8Array };

/** Posts the You screen's send form as `member` at `now`, from a phone whose user agent names no one. */
function send(db: Db, member: Member, fields: Fields, now = THURSDAY) {
  const data = new FormData();
  data.append("kind", fields.kind ?? "bug");
  data.append("text", fields.text ?? "The board froze on the 3:30 games.");
  if (fields.screenshot) {
    data.append("screenshot", new File([fields.screenshot.slice()], "shot.jpg", { type: "image/jpeg" }));
  }
  const route = { db, requireMember: async () => member, userAgent: async () => PHONE, now: () => now };
  return sendFromForm(route, data);
}

/** Each of the three handlers, called on `request` for Feedback `id`. */
const handlers = {
  one: (route: FeedbackReadRoute, req: Request) => readOneFeedback(route, req, { id: "1" }),
  open: (route: FeedbackReadRoute, req: Request) => readOpenFeedback(route, req),
  screenshot: (route: FeedbackReadRoute, req: Request) => readFeedbackScreenshot(route, req, { id: "1" }),
};

describe("refusing", () => {
  const each = test.each(Object.entries(handlers));

  each("%s answers 404 when FEEDBACK_READ_KEY is unset, even with a bearer", async (_name, handle) => {
    for (const key of [undefined, ""]) {
      const response = await handle(routeFor(null, key), request("Bearer "));
      expect(response.status).toBe(404);
    }
    expect((await handle(routeFor(null, undefined), withKey())).status).toBe(404);
  });

  each("%s answers 401 to a missing or wrong bearer, before any read", async (_name, handle) => {
    const wrong = [undefined, "", KEY, `Bearer ${KEY}x`, `Bearer ${KEY.slice(1)}`, `Basic ${KEY}`, `bearer ${KEY}`];
    for (const authorization of wrong) {
      const response = await handle(routeFor(null, KEY), request(authorization));
      expect(response.status).toBe(401);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    }
  });
});

/** No member id, name, display name or photo anywhere in what was answered. */
function expectNoMember(body: string, member: Member) {
  for (const word of ["member", "displayName", "display_name", "avatar", "photo", "name"]) {
    expect(body).not.toContain(word);
  }
  expect(body).not.toContain(member.displayName);
}

describe("one Feedback", () => {
  test("answers its fields and whether it has a screenshot, and nothing else", async () => {
    const { db, grandma } = await seedWeek2();
    const shot = await jpeg(SHOT);
    const { sent } = await send(db, grandma, { kind: "idea", text: "A dark mode for night games.", screenshot: shot });

    const response = await readOneFeedback(routeFor(db, KEY), withKey(), { id: String(sent) });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({
      id: sent,
      kind: "idea",
      text: "A dark mode for night games.",
      userAgent: PHONE,
      createdAt: "2026-09-10T20:00:00.000Z",
      doneAt: null,
      hasScreenshot: true,
    });
    expectNoMember(body, grandma);
  });

  test("answers 404 for an id that is not a Feedback", async () => {
    const { db, grandma } = await seedWeek2();
    const { sent } = await send(db, grandma, {});

    for (const id of [String(sent! + 1), "0", "-1", "1.5", "abc", ""]) {
      expect((await readOneFeedback(routeFor(db, KEY), withKey(), { id })).status).toBe(404);
    }
  });
});

describe("the open list", () => {
  test("answers every Feedback not yet Done, oldest first, with the same fields", async () => {
    const { db, jonah, grandma } = await seedWeek2();
    const HOUR = 60 * 60 * 1000;
    const later = await send(db, grandma, { text: "Later." }, new Date(THURSDAY.getTime() + 2 * HOUR));
    const done = await send(db, jonah, { text: "Done already." }, THURSDAY);
    const shot = await jpeg(SHOT);
    const earlier = await send(db, jonah, { kind: "idea", text: "Earlier.", screenshot: shot }, new Date(THURSDAY.getTime() - HOUR));
    await setFeedbackDone(db, jonah, done.sent!, true, THURSDAY);

    const response = await readOpenFeedback(routeFor(db, KEY), withKey());

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.text();
    expect(JSON.parse(body)).toEqual([
      {
        id: earlier.sent,
        kind: "idea",
        text: "Earlier.",
        userAgent: PHONE,
        createdAt: "2026-09-10T19:00:00.000Z",
        doneAt: null,
        hasScreenshot: true,
      },
      {
        id: later.sent,
        kind: "bug",
        text: "Later.",
        userAgent: PHONE,
        createdAt: "2026-09-10T22:00:00.000Z",
        doneAt: null,
        hasScreenshot: false,
      },
    ]);
    expectNoMember(body, grandma);
    expectNoMember(body, jonah);
  });

  test("answers an empty list when nothing is open", async () => {
    const { db } = await seedWeek2();

    const response = await readOpenFeedback(routeFor(db, KEY), withKey());

    expect(await response.json()).toEqual([]);
  });
});

describe("the screenshot", () => {
  test("answers the JPEG bytes, never cached", async () => {
    const { db, grandma } = await seedWeek2();
    const shot = await jpeg(SHOT);
    const { sent } = await send(db, grandma, { screenshot: shot });

    const response = await readFeedbackScreenshot(routeFor(db, KEY), withKey(), { id: String(sent) });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(shot);
  });

  test("answers 404 for a Feedback without one, or no Feedback at all", async () => {
    const { db, grandma } = await seedWeek2();
    const { sent } = await send(db, grandma, {});

    for (const id of [String(sent), String(sent! + 1), "abc"]) {
      expect((await readFeedbackScreenshot(routeFor(db, KEY), withKey(), { id })).status).toBe(404);
    }
  });
});
