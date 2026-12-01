import { Refusal } from "@/lib/refusal";
import type { CfbdClient, WeekQuery } from "./types";
import { cfbdWeekOf, inWeek } from "./weeks";

const CFBD_BASE_URL = "https://api.collegefootballdata.com";

/**
 * How long one game's play-by-play may take. The stale gate fetches every
 * live game inside a member's request, so a game the feed is slow on must not
 * hold the Live Board up: it times out, keeps the plays it last stored, and
 * the others carry on.
 */
export const LIVE_PLAYS_TIMEOUT_MS = 8_000;

/**
 * How long a box-score or roster call may take. They are larger (2.5 MB for
 * a week's player stats, 9 MB for a season's roster) and run inside a
 * member's request like the plays, so they get longer, but still a bound: a
 * call that times out is retried on the next claim.
 */
export const STATS_TIMEOUT_MS = 15_000;

/**
 * The longest a 429's `retry-after` is waited out. CFBD allows one open call
 * per endpoint per key and asks for a second's wait; a longer ask is capped
 * rather than honoured, because the wait is inside a member's request.
 */
const MAX_RETRY_WAIT_MS = 2_000;

/**
 * A `Refusal`, not a fault: the feed being down is not the commissioner's
 * mistake, but "Check the feed now" is a button they pressed, so the honest
 * answer is a sentence under it rather than the error page. The message names
 * the service and the status so they can tell an outage from a bad key.
 */
export class CfbdError extends Refusal {
  constructor(
    public readonly status: number,
    path: string,
  ) {
    super(`CollegeFootballData returned ${status} for ${path}.`);
  }
}

/**
 * The live client. Server-side only: the key never reaches the browser.
 * Quota is monthly (5,000 calls on the $1 tier), so callers cache results.
 */
export function httpCfbd(apiKey: string, fetchImpl: typeof fetch = fetch): CfbdClient {
  async function get<T>(
    path: string,
    params: Record<string, string | number> = {},
    signal?: AbortSignal,
  ): Promise<T> {
    const url = new URL(path, CFBD_BASE_URL);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    const send = () => fetchImpl(url, { headers: { Authorization: `Bearer ${apiKey}` }, signal });
    let response = await send();
    // Another call to the same endpoint is open: a commissioner's "Check the
    // feed now" landing on a gated pass. One retry after the wait CFBD asks
    // for; a 429 costs no quota, so the retry is free.
    if (response.status === 429) {
      const seconds = Number(response.headers.get("retry-after") ?? 1);
      const wait = Math.min(Number.isFinite(seconds) ? seconds * 1000 : 1000, MAX_RETRY_WAIT_MS);
      await new Promise((resolve) => setTimeout(resolve, wait));
      response = await send();
    }
    if (!response.ok) throw new CfbdError(response.status, path);
    return (await response.json()) as T;
  }

  /**
   * A week-scoped read: the app Week's CFBD week, and, for a postseason Week,
   * only the rows kicking off inside its dates. The rows that carry no kickoff
   * (win probability, box scores) come back whole; their callers key them by
   * the Week's own games, so another Week's rows are never read.
   */
  async function weekly<T>(
    path: string,
    q: WeekQuery,
    { extra = {}, kickoff, signal }: { extra?: Record<string, string>; kickoff?: (row: T) => string; signal?: AbortSignal } = {},
  ): Promise<T[]> {
    const cfbdWeek = cfbdWeekOf(q);
    const rows = await get<T[]>(
      path,
      { year: q.year, week: cfbdWeek.week, seasonType: cfbdWeek.seasonType, ...extra },
      signal,
    );
    return kickoff ? rows.filter((row) => inWeek(cfbdWeek, kickoff(row))) : rows;
  }

  const fbs = { classification: "fbs" };

  return {
    games: (q) => weekly("/games", q, { extra: fbs, kickoff: (g) => g.startDate }),
    // No year or week: the endpoint has neither, and answers the week being played.
    scoreboard: () => get("/scoreboard", { classification: "fbs" }),
    livePlays: (gameId) => get("/live/plays", { gameId }, AbortSignal.timeout(LIVE_PLAYS_TIMEOUT_MS)),
    gameTeamStats: (q) =>
      weekly("/games/teams", q, { extra: fbs, signal: AbortSignal.timeout(STATS_TIMEOUT_MS) }),
    gamePlayerStats: (q) =>
      weekly("/games/players", q, { extra: fbs, signal: AbortSignal.timeout(STATS_TIMEOUT_MS) }),
    roster: (year) => get("/roster", { year }, AbortSignal.timeout(STATS_TIMEOUT_MS)),
    rankings: (year) => get("/rankings", { year, seasonType: "regular" }),
    lines: (q) => weekly("/lines", q, { kickoff: (g) => g.startDate }),
    seasonGames: (year) => get("/games", { year, seasonType: "regular", classification: "fbs" }),
    records: (year) => get("/records", { year }),
    teamStats: (year) => get("/stats/season", { year }),
    media: (q) => weekly("/games/media", q, { kickoff: (m) => m.startTime }),
    pregameWinProbability: (q) => weekly("/metrics/wp/pregame", q),
    venues: () => get("/venues"),
    weather: (q) => weekly("/games/weather", q, { kickoff: (w) => w.startTime }),
  };
}
