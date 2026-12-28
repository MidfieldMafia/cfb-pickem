/**
 * The live CollegeFootballData client, through the `fetchImpl` it has always
 * taken and nothing ever passed. Every other CFBD suite runs on `recordedCfbd`,
 * so until now the one adapter that actually talks to the API was the only
 * unverified part of the seam: the URLs, the query strings, the two defaults
 * baked in here rather than at the call sites, and the key on the header.
 *
 * These are worth pinning because they are invisible from inside the app. A
 * dropped `classification` still type-checks, still returns games, and quietly
 * bills FCS matchups against a 5,000-call monthly quota.
 */
import { describe, expect, test } from "vitest";
import { CfbdError, httpCfbd } from "./http";

const WEEK = { year: 2026, week: 2 } as const;

/**
 * A `fetch` that answers everything with `body` and records what it was asked
 * for. Each call is kept as its parsed URL, so a test asserts on the path and
 * the params rather than on string order.
 */
function spyFetch(body: unknown = [], init: { ok?: boolean; status?: number; headers?: HeadersInit } = {}) {
  const calls: { url: URL; headers: Headers; signal: AbortSignal | null | undefined }[] = [];
  const impl = (async (input: URL | RequestInfo, options?: RequestInit) => {
    calls.push({ url: new URL(String(input)), headers: new Headers(options?.headers), signal: options?.signal });
    return {
      ok: init.ok ?? true,
      status: init.status ?? 200,
      headers: new Headers(init.headers),
      json: async () => body,
    } as Response;
  }) as typeof fetch;
  return { impl, calls, only: () => calls[0] };
}

/** The query string as a plain object, so an assertion reads as the request. */
const paramsOf = (url: URL) => Object.fromEntries(url.searchParams);

/** The `CfbdError` a call threw, so its fields can be read rather than matched. */
async function refusalOf(run: () => Promise<unknown>): Promise<CfbdError> {
  try {
    await run();
  } catch (error) {
    return error as CfbdError;
  }
  throw new Error("The client resolved a response it should have thrown on.");
}

describe("the request the live client builds", () => {
  test("livePlays asks for one game, and gives up rather than hold a member's request", async () => {
    const fetch = spyFetch({ drives: [] });
    await httpCfbd("secret", fetch.impl).livePlays(401869941);

    const { url, signal } = fetch.only();
    expect(url.pathname).toBe("/live/plays");
    expect(paramsOf(url)).toEqual({ gameId: "401869941" });
    // A timeout signal: the one call here a slow answer from a single game could otherwise stall.
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
  });

  test("livePlays waits out a 429 once and asks again: CFBD allows one open call per endpoint per key", async () => {
    let calls = 0;
    const impl = (async () => {
      calls += 1;
      return calls === 1
        ? ({ ok: false, status: 429, headers: new Headers({ "retry-after": "0" }), json: async () => ({}) } as Response)
        : ({ ok: true, status: 200, headers: new Headers(), json: async () => ({ drives: [] }) } as Response);
    }) as typeof fetch;

    expect(await httpCfbd("secret", impl).livePlays(401869941)).toEqual({ drives: [] });
    expect(calls).toBe(2);
  });

  test("livePlays gives up after a second 429 rather than keep a member waiting", async () => {
    const fetch = spyFetch({}, { ok: false, status: 429, headers: { "retry-after": "0" } });
    const error = await refusalOf(() => httpCfbd("secret", fetch.impl).livePlays(401869941));

    expect(error.status).toBe(429);
    expect(fetch.calls).toHaveLength(2);
  });

  test("games asks for the FBS regular season for one week", async () => {
    const fetch = spyFetch();
    await httpCfbd("secret", fetch.impl).games(WEEK);

    const { url } = fetch.only();
    expect(url.origin).toBe("https://api.collegefootballdata.com");
    expect(url.pathname).toBe("/games");
    expect(paramsOf(url)).toEqual({
      year: "2026",
      week: "2",
      // Neither of these is passed by any caller: the client is where the app
      // decides it means FBS regular-season football.
      seasonType: "regular",
      classification: "fbs",
    });
  });

  test("the key rides on the Authorization header and never in the query", async () => {
    const fetch = spyFetch();
    await httpCfbd("secret-key", fetch.impl).games(WEEK);

    const { url, headers } = fetch.only();
    expect(headers.get("Authorization")).toBe("Bearer secret-key");
    expect(url.search).not.toContain("secret-key");
  });

  test("the scoreboard asks for the FBS board and nothing else, because the endpoint takes no week", async () => {
    const fetch = spyFetch();
    await httpCfbd("secret", fetch.impl).scoreboard();

    const { url } = fetch.only();
    expect(url.pathname).toBe("/scoreboard");
    expect(paramsOf(url)).toEqual({ classification: "fbs" });
  });

  test("every week-scoped endpoint carries the regular-season default", async () => {
    const fetch = spyFetch();
    const client = httpCfbd("secret", fetch.impl);

    await client.lines(WEEK);
    await client.media(WEEK);
    await client.pregameWinProbability(WEEK);
    await client.weather(WEEK);

    expect(fetch.calls.map(({ url }) => [url.pathname, paramsOf(url)])).toEqual([
      ["/lines", { year: "2026", week: "2", seasonType: "regular" }],
      ["/games/media", { year: "2026", week: "2", seasonType: "regular" }],
      ["/metrics/wp/pregame", { year: "2026", week: "2", seasonType: "regular" }],
      // On the $1 tier, which is why it is a call at all rather than a guess.
      ["/games/weather", { year: "2026", week: "2", seasonType: "regular" }],
    ]);
  });

  test("the season-wide endpoints take a year, and only two of them narrow it", async () => {
    const fetch = spyFetch();
    const client = httpCfbd("secret", fetch.impl);

    await client.rankings(2026);
    await client.seasonGames(2026);
    await client.records(2026);
    await client.teamStats(2026);
    await client.venues();

    expect(fetch.calls.map(({ url }) => [url.pathname, paramsOf(url)])).toEqual([
      ["/rankings", { year: "2026", seasonType: "regular" }],
      // The season-wide games call narrows to FBS the same way the weekly one does.
      ["/games", { year: "2026", seasonType: "regular", classification: "fbs" }],
      ["/records", { year: "2026" }],
      ["/stats/season", { year: "2026" }],
      // Venues are not a season's; no params at all.
      ["/venues", {}],
    ]);
  });

  test("a week is passed through as given rather than defaulted", async () => {
    const fetch = spyFetch();
    await httpCfbd("secret", fetch.impl).games({ year: 2025, week: 14 });

    expect(paramsOf(fetch.only().url)).toMatchObject({ year: "2025", week: "14" });
  });
});

describe("when the API refuses", () => {
  test("the status and the path come back on the error, and the body is never read", async () => {
    let read = false;
    const impl = (async () =>
      ({
        ok: false,
        status: 429,
        headers: new Headers({ "retry-after": "0" }),
        json: async () => {
          read = true;
          return {};
        },
      }) as unknown as Response) as typeof fetch;

    await expect(httpCfbd("secret", impl).games(WEEK)).rejects.toThrow(CfbdError);
    await expect(httpCfbd("secret", impl).games(WEEK)).rejects.toThrow(
      "CollegeFootballData returned 429 for /games.",
    );
    expect(read).toBe(false);
  });

  test("the error carries the status as a field, so a caller can tell quota from a fault", async () => {
    const fetch = spyFetch([], { ok: false, status: 401 });

    const error = await refusalOf(() => httpCfbd("bad-key", fetch.impl).venues());

    expect(error).toBeInstanceOf(CfbdError);
    expect(error.status).toBe(401);
  });
});

describe("the response", () => {
  test("comes back as the endpoint's own shape, parsed once", async () => {
    const games = [{ id: 1, completed: false }];
    const fetch = spyFetch(games);

    expect(await httpCfbd("secret", fetch.impl).games(WEEK)).toEqual(games);
    expect(fetch.calls).toHaveLength(1);
  });
});

/**
 * An app Week past 14 is not CFBD's week of that number (#621, #608): CFBD
 * files every bowl and CFP game as `postseason` week 1, so Weeks 15 to 19 ask
 * for that one week and keep only the games inside their own dates.
 */
describe("the postseason Weeks", () => {
  /** A postseason game as `/games` lists it, with only what the window reads filled in. */
  const bowl = (id: number, startDate: string) => ({ id, startDate, seasonType: "postseason", week: 1 });
  const POSTSEASON = [
    bowl(1, "2026-12-15T23:00:00.000Z"), // Tue Dec 15, Salute to Veterans: Week 15
    bowl(2, "2026-12-20T01:00:00.000Z"), // Sat Dec 19, 8 p.m. ET, CFP First Round: still Week 15
    bowl(3, "2026-12-21T19:00:00.000Z"), // Mon Dec 21: Week 16
    bowl(7, "2026-12-27T03:30:00.000Z"), // Sat Dec 26, 10:30 p.m. ET: still Week 16
    bowl(8, "2026-12-28T19:00:00.000Z"), // Mon Dec 28: Week 17
    bowl(4, "2027-01-03T00:30:00.000Z"), // Sat Jan 2, 7:30 p.m. ET: still Week 17
    bowl(5, "2027-01-15T00:30:00.000Z"), // Thu Jan 14, Orange Bowl semifinal: Week 18
    bowl(6, "2027-01-26T00:30:00.000Z"), // Mon Jan 25, National Championship: Week 19
  ];

  test("Week 14 is still CFBD's regular week 14: Championship Week", async () => {
    const fetch = spyFetch();
    await httpCfbd("secret", fetch.impl).games({ year: 2026, week: 14 });

    expect(paramsOf(fetch.only().url)).toEqual({ year: "2026", week: "14", seasonType: "regular", classification: "fbs" });
  });

  test("Week 15 asks for CFBD's postseason week 1 and keeps the games from Sat Dec 12 to Sat Dec 19", async () => {
    const fetch = spyFetch(POSTSEASON);
    const games = await httpCfbd("secret", fetch.impl).games({ year: 2026, week: 15 });

    expect(paramsOf(fetch.only().url)).toEqual({ year: "2026", week: "1", seasonType: "postseason", classification: "fbs" });
    expect(games.map((g) => g.id)).toEqual([1, 2]);
  });

  test("Weeks 16 to 19 each keep only their own games", async () => {
    const fetch = spyFetch(POSTSEASON);
    const client = httpCfbd("secret", fetch.impl);

    const ids = async (week: number) => (await client.games({ year: 2026, week })).map((g) => g.id);
    expect(await ids(16)).toEqual([3, 7]);
    expect(await ids(17)).toEqual([8, 4]);
    expect(await ids(18)).toEqual([5]);
    expect(await ids(19)).toEqual([6]);
  });

  test("Army–Navy is never a candidate: it is regular week 15, which no app Week asks for", async () => {
    // Sat Dec 12, 2026, 3 p.m. ET: inside Week 15's dates, but CFBD files it
    // as `regular` week 15, and Week 15 reads only `postseason` games.
    const armyNavy = { id: 401862844, startDate: "2026-12-12T20:00:00.000Z", seasonType: "regular", week: 15 };
    const asked: Record<string, string>[] = [];
    const impl = (async (input: URL | RequestInfo) => {
      const params = paramsOf(new URL(String(input)));
      asked.push(params);
      const body = params.seasonType === "regular" && params.week === "15" ? [armyNavy] : POSTSEASON;
      return { ok: true, status: 200, headers: new Headers(), json: async () => body } as Response;
    }) as typeof fetch;

    const games = await httpCfbd("secret", impl).games({ year: 2026, week: 15 });

    expect(games.map((g) => g.id)).not.toContain(401862844);
    expect(asked).toEqual([{ year: "2026", week: "1", seasonType: "postseason", classification: "fbs" }]);
  });

  test("every other week-scoped call for a postseason Week asks for postseason week 1", async () => {
    const fetch = spyFetch();
    const client = httpCfbd("secret", fetch.impl);
    const week = { year: 2026, week: 19 };

    await client.lines(week);
    await client.media(week);
    await client.pregameWinProbability(week);
    await client.weather(week);
    await client.gameTeamStats(week);
    await client.gamePlayerStats(week);

    const postseason = { year: "2026", week: "1", seasonType: "postseason" };
    expect(fetch.calls.map(({ url }) => [url.pathname, paramsOf(url)])).toEqual([
      ["/lines", postseason],
      ["/games/media", postseason],
      ["/metrics/wp/pregame", postseason],
      ["/games/weather", postseason],
      ["/games/teams", { ...postseason, classification: "fbs" }],
      ["/games/players", { ...postseason, classification: "fbs" }],
    ]);
  });

  test("lines, TV and weather keep only the Week's games, by the kickoff each row carries", async () => {
    const client = httpCfbd(
      "secret",
      spyFetch([
        { id: 1, startDate: "2026-12-15T23:00:00.000Z", startTime: "2026-12-15T23:00:00.000Z" },
        { id: 6, startDate: "2027-01-26T00:30:00.000Z", startTime: "2027-01-26T00:30:00.000Z" },
      ]).impl,
    );
    const week = { year: 2026, week: 19 };

    expect((await client.lines(week)).map((g) => g.id)).toEqual([6]);
    expect((await client.media(week)).map((g) => g.id)).toEqual([6]);
    expect((await client.weather(week)).map((g) => g.id)).toEqual([6]);
  });

  test("a season with no postseason dates kept is refused rather than read as one long Week", async () => {
    const fetch = spyFetch(POSTSEASON);

    await expect(httpCfbd("secret", fetch.impl).games({ year: 2031, week: 15 })).rejects.toThrow(
      "There are no postseason dates for 2031 yet.",
    );
    expect(fetch.calls).toHaveLength(0);
  });
});
