/**
 * The Feedback routine's fire (#559) through the send form's seam: a member
 * sends Feedback, then the work left for after the response runs, observed
 * through a recording fetch. What it sends, when it sends nothing, and that a
 * failed fire is logged once, never retried, and never touches the push.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { pushSubscriptions, type Member } from "@/db/schema";
import type { Pusher } from "@/lib/push/sender";
import { joinAt, seedWeek2, THURSDAY, TUESDAY } from "@/test/week-2";
import { DAILY_FEEDBACK_LIMIT } from "./limits";
import { sendFromForm } from "./route";
import { ROUTINE_API_VERSION, routineFireFromEnv, type RoutineFire } from "./routine";

const FIRE_URL = "https://api.anthropic.com/v1/claude_code/routines/trig_test/fire";
const TOKEN = "sk-ant-oat01-test";

interface Call {
  url: string;
  init: RequestInit;
}

/** A fetch that records each call and answers with `respond`. */
function recordingFetch(respond: () => Promise<Response> = async () => new Response("{}", { status: 200 })) {
  const calls: Call[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return respond();
  };
  return { calls, fetch: fetch as typeof globalThis.fetch };
}

function pusher(): Pusher & { sent: number } {
  const p = {
    sent: 0,
    async send() {
      p.sent++;
      return "sent" as const;
    },
  };
  return p;
}

afterEach(() => vi.restoreAllMocks());

async function seed(options: { routine?: RoutineFire | null; pusher?: Pusher | null } = {}) {
  const fixture = await seedWeek2();
  const katie = await joinAt(fixture.db, fixture.jonah, "Katie", TUESDAY);
  /** Jonah, the commissioner, has a phone, so New Feedback has someone to push. */
  await fixture.db
    .insert(pushSubscriptions)
    .values({ memberId: fixture.jonah.id, endpoint: "https://web.push.apple.com/jonah", p256dh: "key", auth: "secret" });
  const pending: (() => Promise<unknown>)[] = [];
  /** `who` sends Feedback through the form; the after-response work waits in `pending`. */
  const submit = (who: Member, text: string) => {
    const data = new FormData();
    data.append("kind", "bug");
    data.append("text", text);
    return sendFromForm(
      {
        db: fixture.db,
        requireMember: async () => who,
        userAgent: async () => "test",
        now: () => THURSDAY,
        pusher: () => options.pusher ?? null,
        routine: () => options.routine ?? null,
        afterResponse: (task) => pending.push(task),
      },
      data,
    );
  };
  /** Runs the after-response work as `after()` would: each task on its own, a throw kept to that task. */
  const runAfter = async () => Promise.allSettled(pending.splice(0).map((task) => task()));
  return { ...fixture, katie, pending, submit, runAfter };
}

describe("Feedback routine fire", () => {
  test("fires once after the response, with only the Feedback's id", async () => {
    const { calls, fetch } = recordingFetch();
    const { grandma, submit, runAfter } = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch } });

    const state = await submit(grandma, "The board froze on the 3:30 games.");
    expect(calls).toEqual([]);
    await runAfter();

    expect(calls).toHaveLength(1);
    const [{ url, init }] = calls;
    expect(url).toBe(FIRE_URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: `Bearer ${TOKEN}`,
      "anthropic-version": ROUTINE_API_VERSION,
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({ text: `Feedback #${state.sent}` });
  });

  test("a refused fire is logged once with its status and the id, not retried, and the member still sees the thanks", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { calls, fetch } = recordingFetch(async () => new Response("rate limited", { status: 429 }));
    const { grandma, submit, runAfter } = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch } });

    const state = await submit(grandma, "Nothing loads.");
    const results = await runAfter();

    expect(state.sent).toEqual(expect.any(Number));
    expect(state.error).toBeUndefined();
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(" "))).toContain(`Feedback #${state.sent}`);
    expect(String(warn.mock.calls[0].join(" "))).toContain("429");
  });

  test("a fire that never reaches the API is logged once and swallowed", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { calls, fetch } = recordingFetch(async () => {
      throw new TypeError("fetch failed");
    });
    const { grandma, submit, runAfter } = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch } });

    const state = await submit(grandma, "Nothing loads.");
    const results = await runAfter();

    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(" "))).toContain(`Feedback #${state.sent}`);
    expect(String(warn.mock.calls[0].join(" "))).toContain("fetch failed");
  });

  test("a failed fire does not stop the New Feedback push, nor a failed push the fire", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const failing = recordingFetch(async () => new Response("", { status: 500 }));
    const push = pusher();
    const first = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch: failing.fetch }, pusher: push });
    await first.submit(first.grandma, "Nothing loads.");
    await first.runAfter();
    expect(push.sent).toBe(1);

    const ok = recordingFetch();
    const broken: Pusher = {
      async send() {
        throw new Error("push services down");
      },
    };
    const second = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch: ok.fetch }, pusher: broken });
    await second.submit(second.grandma, "Nothing loads.");
    await second.runAfter();
    expect(ok.calls).toHaveLength(1);
  });

  test("with no routine configured, nothing is fired and the Feedback is still sent", async () => {
    const { grandma, submit, pending } = await seed({ routine: null });

    const state = await submit(grandma, "Nothing loads.");

    expect(state.sent).toEqual(expect.any(Number));
    expect(pending).toEqual([]);
  });

  test("a refused Feedback fires nothing", async () => {
    const { calls, fetch } = recordingFetch();
    const { grandma, submit, runAfter } = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch } });

    expect(await submit(grandma, "   ")).toMatchObject({ error: expect.any(String) });
    await runAfter();
    expect(calls).toEqual([]);
  });

  test("Feedback over the daily cap fires nothing", async () => {
    const { calls, fetch } = recordingFetch();
    const { katie, submit, runAfter } = await seed({ routine: { url: FIRE_URL, token: TOKEN, fetch } });
    for (let i = 0; i < DAILY_FEEDBACK_LIMIT; i++) await submit(katie, `Bug ${i}`);
    await runAfter();
    calls.length = 0;

    expect(await submit(katie, "One more.")).toMatchObject({ error: expect.stringContaining("most in a day") });
    await runAfter();
    expect(calls).toEqual([]);
  });
});

describe("routineFireFromEnv", () => {
  test("reads the fire URL and token, trimmed", () => {
    expect(
      routineFireFromEnv({ FEEDBACK_ROUTINE_FIRE_URL: ` ${FIRE_URL} `, FEEDBACK_ROUTINE_TOKEN: ` ${TOKEN}\n` }),
    ).toMatchObject({ url: FIRE_URL, token: TOKEN, fetch: expect.any(Function) });
  });

  test.each([
    ["neither", {}],
    ["no token", { FEEDBACK_ROUTINE_FIRE_URL: FIRE_URL }],
    ["no URL", { FEEDBACK_ROUTINE_TOKEN: TOKEN }],
    ["a blank token", { FEEDBACK_ROUTINE_FIRE_URL: FIRE_URL, FEEDBACK_ROUTINE_TOKEN: " " }],
  ])("is null with %s set, so nothing fires", (_name, env) => {
    expect(routineFireFromEnv(env)).toBeNull();
  });
});
