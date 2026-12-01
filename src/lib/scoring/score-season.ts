import { sharedPositions } from "./positions";
import { scoreWeek } from "./score-week";
import { stretchOf, type Stretch } from "./stretch";
import type {
  LeaderboardRow,
  Member,
  MemberId,
  Rules,
  SeasonResult,
  Week,
  WeekResult,
  WeeklyScore,
} from "./types";

/**
 * One member's score for one week, tagged with what the season needs to know
 * about that week. `complete` and `won` are read off the WeekResult once here
 * rather than re-derived per member while building the Leaderboard.
 */
interface SeasonScore {
  score: WeeklyScore;
  /** Every non-void game was final: the week counts toward Weekly Wins and tiebreaker error. */
  complete: boolean;
  won: boolean;
}

/**
 * Every member's weeks gathered in one pass, so a Leaderboard row is a lookup
 * rather than a scan of every week's scores for every member.
 */
function seasonScores(results: WeekResult[]): Map<MemberId, SeasonScore[]> {
  const byMember = new Map<MemberId, SeasonScore[]>();
  for (const result of results) {
    const winners = new Set(result.weeklyWin?.winners);
    for (const score of result.scores) {
      // The one place the Played Week rule reaches the season. `scoreWeek` hands
      // back everyone on the board so the week's own screens can show a member
      // who sat it out at zero; the season must not count that row, or the week
      // would land in weeks played and drag both averages down with it.
      if (!score.played) continue;
      const entry: SeasonScore = {
        score,
        complete: result.complete,
        won: result.complete && winners.has(score.memberId),
      };
      const bucket = byMember.get(score.memberId);
      if (bucket) bucket.push(entry);
      else byMember.set(score.memberId, [entry]);
    }
  }
  return byMember;
}

/**
 * `seasonScores` has already dropped the weeks a member did not play, so their
 * entries *are* their Played Weeks and the rule is not re-applied here. Every
 * figure below counts entries, which is why one filter upstream is enough to
 * keep a skipped week out of all of them at once.
 */
function leaderboardRow(member: Member, entries: SeasonScore[]): LeaderboardRow {
  const totalPoints = entries.reduce((sum, e) => sum + e.score.points, 0);
  const completed = entries.filter((e) => e.complete);
  // A Guess actually submitted, scored against a real combined total. Excludes
  // both a skipped Guess (tiebreakerGuess null) and a Void Tiebreaker Game
  // (tiebreakerError stays null for everyone that week; see combinedFinalScore).
  const guessed = completed.filter((e) => e.score.tiebreakerGuess !== null && e.score.tiebreakerError !== null);
  return {
    memberId: member.id,
    rank: 0,
    previousRank: null,
    totalPoints,
    correct: entries.reduce((sum, e) => sum + e.score.correct, 0),
    incorrect: entries.reduce((sum, e) => sum + e.score.incorrect, 0),
    weeklyWins: entries.filter((e) => e.won).length,
    weeksPlayed: entries.length,
    averagePoints: entries.length === 0 ? null : totalPoints / entries.length,
    cumulativeTiebreakerError: completed.reduce((sum, e) => sum + (e.score.tiebreakerError ?? 0), 0),
    averageTiebreakerMiss:
      guessed.length === 0 ? null : guessed.reduce((sum, e) => sum + e.score.tiebreakerError!, 0) / guessed.length,
  };
}

/** Season tiebreak order: total points, then weekly wins, then lowest cumulative tiebreaker error. */
function compareSeason(a: LeaderboardRow, b: LeaderboardRow): number {
  if (a.totalPoints !== b.totalPoints) return b.totalPoints - a.totalPoints;
  if (a.weeklyWins !== b.weeklyWins) return b.weeklyWins - a.weeklyWins;
  return a.cumulativeTiebreakerError - b.cumulativeTiebreakerError;
}

/** Assign 1-based ranks; rows that tie on every tiebreak share a rank and the next rank is skipped. */
function rank(rows: LeaderboardRow[]): LeaderboardRow[] {
  const sorted = [...rows].sort(compareSeason);
  const ranks = sharedPositions(sorted, compareSeason);
  return sorted.map((row, i) => ({ ...row, rank: ranks[i] }));
}

/** The Leaderboard over a set of graded weeks: one row per member, ranked, every `previousRank` null. */
export function standings(results: WeekResult[], members: Member[]): LeaderboardRow[] {
  const byMember = seasonScores(results);
  return rank(members.map((member) => leaderboardRow(member, byMember.get(member.id) ?? [])));
}

/**
 * One stretch's Leaderboard (`stretchOf`): `standings` over its Weeks, with each
 * row's `previousRank` taken from the board as it stood before the stretch's
 * latest Week — ranked over the same graded Weeks rather than by scoring any of
 * them a second time. The latest Week is the highest week number rather than the
 * last one passed in, so nothing here leans on read order.
 */
function board(results: WeekResult[], members: Member[]): LeaderboardRow[] {
  const latest = Math.max(...results.map((r) => r.weekNumber));
  const before = standings(
    results.filter((r) => r.weekNumber !== latest),
    members,
  );
  const previous = new Map(before.map((row) => [row.memberId, row]));
  return standings(results, members).map((row) => {
    // A member with no weeks on the earlier board held no place on it, which
    // is a different thing from having held last place.
    const was = previous.get(row.memberId)!;
    return { ...row, previousRank: was.weeksPlayed === 0 ? null : was.rank };
  });
}

/**
 * Every published Week graded, and the two Leaderboards built from them (ADR
 * 0002): the Season board over Weeks 1 to 13, which never moves after Week 13,
 * and the Postseason board over every Week after, from zero. Each counts only
 * its own Weeks, in every figure, arrows included.
 *
 * `onBoard` says who has a row on each board; every member passed has one on
 * both when it is left out. Every member is graded on every Week either way.
 */
export function scoreSeason(
  rules: Rules,
  weeks: Week[],
  members: Member[],
  onBoard: (member: Member, stretch: Stretch) => boolean = () => true,
): SeasonResult {
  const results = weeks.filter((w) => w.published).map((week) => scoreWeek(rules, week, members));
  const boardOf = (stretch: Stretch) =>
    board(
      results.filter((r) => stretchOf(r.weekNumber) === stretch),
      members.filter((m) => onBoard(m, stretch)),
    );
  return { weeks: results, leaderboard: boardOf("season"), postseason: boardOf("postseason") };
}
