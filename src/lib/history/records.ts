/**
 * Records (#619, GLOSSARY.md "History & Records"): a group's best Week and
 * best Season for each record, all-time across the seasons it played in the
 * app. Pure over the same graded seasons `./seasons` takes, so every rule is
 * tested without a database; `./read` grades them.
 *
 * - **Season** is the regular season, Weeks 1 to `REGULAR_SEASON_FINAL_WEEK`:
 *   Championship Week and the Postseason count in neither column.
 * - Only **settled** Weeks (the graded Week's `complete`) and only a member's
 *   **Played Weeks** count, as on the Leaderboard.
 * - The averages and rates (the Season Tiebreaker Guess, Lock record and
 *   Win %) count only a member who played at least 70% of that season's
 *   settled regular-season Weeks (`qualifies`); totals need no minimum.
 * - **Ties** hold the record together, and a member who left keeps theirs.
 */
import { andJoin, listNames, record, tiebreakerMissLabel } from "@/lib/results/summary";
import { REGULAR_SEASON_FINAL_WEEK } from "@/lib/scoring";
import { standings } from "@/lib/scoring/score-season";
import type { LeaderboardRow, MemberId, WeekResult, WeeklyScore } from "@/lib/scoring/types";
import type { GroupSeason } from "./seasons";

/** One member holding a record, and whether they have since left the group. */
export interface Holder<M> {
  member: M;
  left: boolean;
}

/** A record's figure and who holds it, as its column shows them. */
export interface Mark<M> {
  /** The figure, formatted: "110", "6.2", "11–2", "60.3". */
  value: string;
  /** The unit after it: "points", "off", "wins", "%", or "" for a Lock record. */
  unit: string;
  /** Every holder, once each, in the order they first set it. */
  holders: Holder<M>[];
  /** When it was set: "Week 9, 2026", "Weeks 4 and 10, 2026", "Regular season, 2026". */
  when: string;
}

/** One row of the Records page. */
export interface RecordRow<M> {
  name: "Weekly Score" | "Tiebreaker Guess" | "Weekly Wins" | "Lock record" | "Win %";
  /** False for a record kept only over a Season, whose Week column is a dash. */
  hasWeek: boolean;
  /** The best Week, or null when there is none: no Week version, or no holder yet. */
  week: Mark<M> | null;
  /** The best regular season, or null while nobody qualifies. */
  season: Mark<M> | null;
}

/** One member's figure in one Week (`week` set) or one regular season. */
interface Entry<V> {
  memberId: MemberId;
  year: number;
  week?: number;
  value: V;
}

/** Correct and incorrect, of Picks or of Locks. */
interface Tally {
  correct: number;
  incorrect: number;
}

/**
 * Better rate first, compared by cross-multiplying so two equal rates are
 * equal, never a hair apart in floating point.
 */
function byRate(a: Tally, b: Tally): number {
  return b.correct * (a.correct + a.incorrect) - a.correct * (b.correct + b.incorrect);
}

/** The Lock record's order: better Lock win %, then more correct Locks (#619, an assumption to confirm). */
function byLockRecord(a: Tally, b: Tally): number {
  return byRate(a, b) || b.correct - a.correct;
}

/** A member's Lock record over one season's Weeks: a Lock a Void dropped is neither. */
function lockTally(scores: WeeklyScore[]): Tally {
  const outcomes = scores.flatMap((s) =>
    s.lock && !s.lock.dropped ? s.picks.filter((p) => p.gameId === s.lock!.gameId).map((p) => p.outcome) : [],
  );
  return { correct: outcomes.filter((o) => o === "correct").length, incorrect: outcomes.filter((o) => o === "incorrect").length };
}

/** The share of a season's settled regular-season Weeks a member must play for an average or rate to count. */
const MINIMUM_SHARE = { of: 10, at: 7 };

/** At least 70% of `settled` Weeks played: 10 of 13, rounded up, in whole numbers so 7 of 10 is never 8. */
export function qualifies(played: number, settled: number): boolean {
  return played * MINIMUM_SHARE.of >= settled * MINIMUM_SHARE.at;
}

/** One season cut to its settled regular-season Weeks. */
interface SettledSeason<M> {
  source: GroupSeason<M>;
  weeks: WeekResult[];
  /** The season's line for each member over those Weeks, the Leaderboard's figures. */
  rows: LeaderboardRow[];
}

function settledRegularSeason<M>(source: GroupSeason<M>): SettledSeason<M> {
  const weeks = source.graded.weeks.filter((w) => w.complete && w.weekNumber <= REGULAR_SEASON_FINAL_WEEK);
  return { source, weeks, rows: standings(weeks, [...source.candidates]).filter((row) => row.weeksPlayed > 0) };
}

/** Every entry level with the best by `compare` (negative when `a` is better), or none. */
function best<V>(entries: Entry<V>[], compare: (a: V, b: V) => number): Entry<V>[] {
  const sorted = [...entries].sort((a, b) => compare(a.value, b.value) || a.year - b.year || (a.week ?? 0) - (b.week ?? 0));
  return sorted.length === 0 ? [] : sorted.filter((e) => compare(e.value, sorted[0].value) === 0);
}

/** "Week 9, 2026", "Weeks 4 and 10, 2026", or "Week 3, 2026 and Week 2, 2027". */
function weeksWhen(entries: Entry<unknown>[]): string {
  const years = [...new Set(entries.map((e) => e.year))];
  return andJoin(
    years.map((year) => {
      const weeks = [...new Set(entries.filter((e) => e.year === year).map((e) => e.week!))];
      return `${weeks.length === 1 ? "Week" : "Weeks"} ${andJoin(weeks.map(String))}, ${year}`;
    }),
  );
}

/** "Regular season, 2026", or "Regular seasons, 2026 and 2027" when a tie spans them. */
function seasonsWhen(entries: Entry<unknown>[]): string {
  const years = [...new Set(entries.map((e) => e.year))];
  return `Regular season${years.length === 1 ? "" : "s"}, ${andJoin(years.map(String))}`;
}

export function records<M>(seasons: readonly GroupSeason<M>[]): RecordRow<M>[] {
  const oldestFirst = [...seasons].sort((a, b) => a.year - b.year);
  const settled = oldestFirst.map(settledRegularSeason);

  // A holder is named, and marked as left, from the newest season that graded them.
  const who = new Map<MemberId, Holder<M>>();
  for (const { named, candidates } of oldestFirst) {
    for (const c of candidates) {
      const member = named.get(c.id);
      if (member !== undefined) who.set(c.id, { member, left: !c.active });
    }
  }

  function mark<V>(winners: Entry<V>[], value: (v: V) => string, unit: (v: V) => string, when: string): Mark<M> | null {
    if (winners.length === 0) return null;
    const holders = [...new Set(winners.map((e) => e.memberId))].map((id) => who.get(id)!);
    return { value: value(winners[0].value), unit: unit(winners[0].value), holders, when };
  }

  const weekScores: Entry<WeeklyScore>[] = settled.flatMap(({ source, weeks }) =>
    weeks.flatMap((w) =>
      w.scores.filter((s) => s.played).map((s) => ({ memberId: s.memberId, year: source.year, week: w.weekNumber, value: s })),
    ),
  );
  const seasonRows: (Entry<LeaderboardRow> & { qualified: boolean })[] = settled.flatMap(({ source, weeks, rows }) =>
    rows.map((row) => ({ memberId: row.memberId, year: source.year, value: row, qualified: qualifies(row.weeksPlayed, weeks.length) })),
  );

  /** "point" or "points", "win" or "wins": the unit after a count. */
  const unit = (count: number, word: string) => (count === 1 ? word : `${word}s`);

  const topScore = best(
    weekScores.filter((e) => e.value.points > 0),
    (a, b) => b.points - a.points,
  );
  const topPoints = best(
    seasonRows.filter((e) => e.value.totalPoints > 0),
    (a, b) => b.totalPoints - a.totalPoints,
  );

  // A Guess actually made, against a Tiebreaker Game that finished: a skipped
  // Guess is scored as 0 for the Week's own order, never a miss to hold a record with.
  const closest = best(
    weekScores.filter((e) => e.value.tiebreakerGuess !== null && e.value.tiebreakerError !== null),
    (a, b) => a.tiebreakerError! - b.tiebreakerError!,
  );
  const closestAverage = best(
    seasonRows.filter((e) => e.qualified && e.value.averageTiebreakerMiss !== null),
    (a, b) => a.averageTiebreakerMiss! - b.averageTiebreakerMiss!,
  );

  const mostWins = best(
    seasonRows.filter((e) => e.value.weeklyWins > 0),
    (a, b) => b.weeklyWins - a.weeklyWins,
  );
  const locks: Entry<Tally>[] = seasonRows
    .filter((e) => e.qualified)
    .map((e) => ({
      ...e,
      value: lockTally(weekScores.filter((w) => w.year === e.year && w.memberId === e.memberId).map((w) => w.value)),
    }))
    .filter((e) => e.value.correct + e.value.incorrect > 0);
  const bestLocks = best(locks, byLockRecord);
  const picks: Entry<Tally>[] = seasonRows
    .filter((e) => e.qualified && e.value.correct + e.value.incorrect > 0)
    .map((e) => ({ ...e, value: { correct: e.value.correct, incorrect: e.value.incorrect } }));
  // Win % alone, so two members level on the rate share it whatever their records.
  const bestPicks = best(picks, byRate);
  const pickRecords = [...new Set(bestPicks.map((e) => record(e.value.correct, e.value.incorrect)))];

  return [
    {
      name: "Weekly Score",
      hasWeek: true,
      week: mark(topScore, (s) => String(s.points), (s) => unit(s.points, "point"), weeksWhen(topScore)),
      season: mark(topPoints, (r) => String(r.totalPoints), (r) => unit(r.totalPoints, "point"), seasonsWhen(topPoints)),
    },
    {
      name: "Tiebreaker Guess",
      hasWeek: true,
      week: mark(closest, (s) => String(s.tiebreakerError), () => "off", weeksWhen(closest)),
      season: mark(
        closestAverage,
        (r) => tiebreakerMissLabel(r.averageTiebreakerMiss),
        () => "off a Week",
        seasonsWhen(closestAverage),
      ),
    },
    {
      name: "Weekly Wins",
      hasWeek: false,
      week: null,
      season: mark(mostWins, (r) => String(r.weeklyWins), (r) => unit(r.weeklyWins, "win"), seasonsWhen(mostWins)),
    },
    {
      name: "Lock record",
      hasWeek: false,
      week: null,
      season: mark(bestLocks, (l) => record(l.correct, l.incorrect), () => "", seasonsWhen(bestLocks)),
    },
    {
      name: "Win %",
      hasWeek: false,
      week: null,
      season: mark(
        bestPicks,
        (p) => ((100 * p.correct) / (p.correct + p.incorrect)).toFixed(1),
        () => "%",
        // The record behind the rate, when every holder shares it.
        seasonsWhen(bestPicks) + (pickRecords.length === 1 ? ` · ${pickRecords[0]}` : ""),
      ),
    },
  ];
}

/**
 * The History page's Records button line: "Best Week: Marcus, 110 points",
 * co-holders joined, or null before any Week is settled.
 */
export function bestWeekLine<M extends { displayName: string }>(rows: readonly RecordRow<M>[]): string | null {
  const top = rows.find((r) => r.name === "Weekly Score")?.week;
  if (!top) return null;
  return `Best Week: ${listNames(top.holders.map((h) => h.member))}, ${top.value} ${top.unit}`;
}
