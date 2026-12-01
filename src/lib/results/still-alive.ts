/**
 * The still-alive mark (#590, design B of #587): before a board's last Week
 * kicks off, the members who can still finish first on it. Since the Postseason
 * (#612) only the Postseason board wears it, before the national championship's
 * Week; the Season board's last Week, Week 13, has kicked off for good.
 * Client-safe like `./json`, which the Leaderboard table imports it beside.
 */
import type { Game } from "@/db/schema";
import { POSTSEASON_FINAL_WEEK, type Stretch } from "@/lib/scoring";
import { effectiveResult } from "./result";

/** What the mark reads of a Leaderboard row: `LeaderboardRow` as its board graded it. */
export interface AliveRow {
  member: { id: number };
  totalPoints: number;
  /** False once the member has left the group: they keep a row, but are never marked. */
  active: boolean;
}

/** What the mark reads of a Weekly Score in the board's last Week. */
export interface AliveScore {
  member: { id: number };
  points: number;
  maxPoints: number;
}

export interface StillAlive {
  /** In board order. */
  alive: number[];
  /** One member is left: the label becomes "Clinched the title". */
  clinched: boolean;
}

/**
 * Who can still finish first on a board. A member is alive when their points
 * on it plus the most its last Week can still add reach the leader's points;
 * everyone tied for first is alive, and the mark does not predict tiebreakers.
 *
 * - **The leader and the group** are the members still in it: one who has left
 *   is passed over for the title (`regularSeasonChampions`), so they are
 *   neither the points to catch nor one of the members "more than half" is
 *   counted of.
 * - **What is still to come** is `maxPoints - points`, since the member's
 *   board total already holds the Week's points so far. A member with no
 *   Weekly Score has nothing to come.
 * - Null, no mark, when more than half the group is alive (the mark would be
 *   on most rows and say little), or when nobody is in the group.
 */
export function stillAlive(board: readonly AliveRow[], lastWeek: readonly AliveScore[]): StillAlive | null {
  const group = board.filter((row) => row.active);
  if (group.length === 0) return null;
  const toCome = new Map(lastWeek.map((s) => [s.member.id, s.maxPoints - s.points]));
  const leader = Math.max(...group.map((row) => row.totalPoints));
  const alive = group
    .filter((row) => row.totalPoints + (toCome.get(row.member.id) ?? 0) >= leader)
    .map((row) => row.member.id);
  if (alive.length * 2 > group.length) return null;
  return { alive, clinched: alive.length === 1 };
}

/** What the mark reads of the published Slate: its Week's number and its games. */
export interface AliveSlate {
  week: { weekNumber: number };
  games: readonly Game[];
}

/**
 * True on the published Slate of Week `lastWeek` while none of its games has
 * kicked off (Void ones set aside, as they never play): the only time the mark
 * shows.
 * Read off each game's own result rather than the clock alone, so a game the
 * feed reports under way ahead of its kickoff time ends it too.
 */
export function beforeWeekKickoff(
  slate: AliveSlate | null,
  lastWeek: number,
  now: Date,
): boolean {
  if (slate?.week.weekNumber !== lastWeek) return false;
  const phases = slate.games.map((game) => effectiveResult(game, now).phase).filter((phase) => phase !== "void");
  return phases.length > 0 && phases.every((phase) => phase === "scheduled");
}

/**
 * The mark for the board on screen, whose rows are `rows` (`board` is null on
 * one Week's standings): only the Postseason board wears it, before Week
 * `POSTSEASON_FINAL_WEEK`, the national championship's, kicks off.
 * That Week's Weekly Scores, its `maxPoints` among them, exist from its
 * Deadline, when it joins `played`, so there is nothing to read before then.
 * The Season board is never marked again (#605): its last Week, Week 13, is
 * over before the Postseason board exists.
 */
export function boardStillAlive(
  board: Stretch | null,
  rows: readonly AliveRow[],
  played: readonly { week: { weekNumber: number }; scores: readonly AliveScore[] }[],
  slate: AliveSlate | null,
  now: Date,
): StillAlive | null {
  if (board !== "postseason") return null;
  const lastWeek = played.find((w) => w.week.weekNumber === POSTSEASON_FINAL_WEEK);
  if (!lastWeek || !beforeWeekKickoff(slate, POSTSEASON_FINAL_WEEK, now)) return null;
  return stillAlive(rows, lastWeek.scores);
}
