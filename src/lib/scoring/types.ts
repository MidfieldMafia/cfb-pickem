/**
 * Scoring engine types. Plain data in, plain data out. Vocabulary follows
 * GLOSSARY.md: Member, Rules, Week, Game, Pick, Lock of the Week,
 * Tiebreaker Guess, Void, Weekly Score, Weekly Win, Leaderboard.
 *
 * Timestamps are ISO 8601 strings in UTC. The engine never reads a clock;
 * callers decide which weeks to pass in.
 */

export type MemberId = string;
export type GameId = string;
export type TeamId = string;

/** Scoring parameters for a season. Inputs to scoring, never baked into totals. */
export interface Rules {
  /** Points for a correct pick. 10 in 2026. */
  pointsPerCorrectPick: number;
  /** Multiplier applied to a correct Lock of the Week. 2 in 2026 (20 points). */
  lockMultiplier: number;
  /**
   * How season standings ties break, most significant first, as a sentence a
   * member can read. Describes what `compareSeason` (score-season.ts) does; it
   * is not read by the comparator, which stays fixed code, so a change to one
   * must be carried to the other by hand. No screen prints it any more: How
   * to play lists the order as its own labels (src/app/rules/page.tsx).
   */
  tiebreakOrder: string;
}

/** A period a member was out of the group: a removal, and the restore that ended it. */
export interface Absence {
  /** ISO 8601 UTC instant the member was removed from the group. */
  from: string;
  /** ISO 8601 UTC instant they were brought back, or null while they are still out. */
  to: string | null;
}

export interface Member {
  id: MemberId;
  /**
   * When the member joined the group being scored — the membership's joined-at,
   * not the site-wide one. One person scored in two groups is two `Member`s
   * here, same id, each with that group's own join date, which is what stops
   * points earned in one group giving them a head start in the other.
   *
   * A week counts as played only if its Deadline fell after this — and only if
   * the member was in the group at the Deadline and made at least one Pick.
   */
  joinedAt: string;
  /**
   * Every period the member was out of this group, oldest first. Omitted for a
   * member who has never been removed, which is nearly all of them.
   *
   * `joinedAt` alone cannot say this. It is a single cutoff, and a removal
   * followed by a restore leaves a *gap* in the middle of a season that no
   * cutoff can express: the weeks either side of the gap still count, and only
   * the ones inside it do not.
   */
  absences?: Absence[];
}

export type GameStatus = "scheduled" | "in_progress" | "final";

/**
 * One matchup on a slate, with its effective result. Result Overrides are
 * applied by the caller before the game reaches the engine.
 */
export interface Game {
  id: GameId;
  homeTeam: TeamId;
  awayTeam: TeamId;
  homeScore: number | null;
  awayScore: number | null;
  status: GameStatus;
  /** Canceled after publish: scores 0 for everyone, drops any Lock on it. A postponed game is not void. */
  void: boolean;
}

export interface Pick {
  memberId: MemberId;
  gameId: GameId;
  team: TeamId;
}

/** A member's Lock of the Week: the one pick marked for the multiplier. */
export interface Lock {
  memberId: MemberId;
  gameId: GameId;
}

export interface TiebreakerGuess {
  memberId: MemberId;
  /** Predicted combined final score of the Tiebreaker Game. */
  guess: number;
}

export interface Week {
  weekNumber: number;
  /** ISO 8601 UTC instant the week's picks lock. */
  deadline: string;
  published: boolean;
  tiebreakerGameId: GameId | null;
  games: Game[];
  picks: Pick[];
  locks: Lock[];
  tiebreakerGuesses: TiebreakerGuess[];
}

export type PickOutcome =
  | "correct"
  | "incorrect"
  /** Game not yet final. Contributes nothing; shown provisionally on the Live Board. */
  | "pending"
  | "void"
  | "unpicked";

export interface PickResult {
  gameId: GameId;
  team: TeamId | null;
  outcome: PickOutcome;
  /** True when the Lock of the Week applies to this pick (not dropped by a Void). */
  locked: boolean;
  points: number;
}

export interface LockResult {
  gameId: GameId;
  /** True when the Lock sat on a Void game and was released. */
  dropped: boolean;
}

export interface WeeklyScore {
  memberId: MemberId;
  /**
   * Whether this Week counts for the member: a Played Week.
   *
   * False for a member who was on the board — they joined before the Deadline —
   * but made no Pick. They keep a row here, at zero, so the Week's own screens
   * can show that they sat it out rather than making them vanish; `scoreSeason`
   * skips those rows, so the week touches no total, average or tiebreak of
   * theirs, and `decideWeeklyWin` never hands them a share of the week.
   *
   * The two halves are deliberately different questions: who is *on* a Week's
   * board, and which of them the Week *counts*. `members/roster.ts` answers the
   * first for the read path; only the engine answers the second.
   */
  played: boolean;
  /**
   * 1-based place in the Week's finish order. Members level on everything that
   * order compares — played, points and Tiebreaker error — share a place, so a
   * tie is never broken by read order.
   */
  place: number;
  points: number;
  /**
   * The most the member can still finish the Week on: `points`, plus what each
   * Pick still pending would earn if it came in, a Lock on it at the
   * `lockMultiplier`. An unpicked or Void game adds nothing, so a Dropped Lock
   * loses its double. Equals `points` once the Week is complete.
   */
  maxPoints: number;
  correct: number;
  incorrect: number;
  pending: number;
  picks: PickResult[];
  lock: LockResult | null;
  tiebreakerGuess: number | null;
  /**
   * Absolute error of the Tiebreaker Guess against the Tiebreaker Game's
   * combined final score. Null until that game is final. A missing guess
   * counts as a guess of 0.
   */
  tiebreakerError: number | null;
}

export type WeeklyWinDecidedBy = "points" | "tiebreaker" | "shared";

export interface WeeklyWin {
  winners: MemberId[];
  points: number;
  decidedBy: WeeklyWinDecidedBy;
  /**
   * The played members tied for the lead on points: the group the Guess was
   * asked to separate. In the Week's finish order, so smallest
   * `tiebreakerError` first once the Tiebreaker Game is final (a missing Guess
   * scored as 0, as everywhere in the engine), and the order members arrived
   * in before then.
   *
   * Empty when one member led outright, and when the Week has no Tiebreaker
   * Game to measure a Guess against — none named, or it is Void — since
   * nobody's place then turns on a Guess.
   */
  contenders: MemberId[];
}

export interface WeekResult {
  weekNumber: number;
  /** Every non-void game is final. Weekly Wins count toward the season only when true. */
  complete: boolean;
  /**
   * Everyone on the Week's board — anyone who joined before the Deadline —
   * sorted Played Weeks first, then by points, then by tiebreaker error. A
   * member who made no Pick is here at zero with `played` false, so a screen
   * shows them sitting the week out and `scoreSeason` still ignores them.
   */
  scores: WeeklyScore[];
  /** Null when nobody *played* the week; a board of members who all sat out has no winner. */
  weeklyWin: WeeklyWin | null;
}

export interface LeaderboardRow {
  memberId: MemberId;
  /** 1-based; members that tie on every season tiebreak share a rank. */
  rank: number;
  /**
   * The rank this member held on the board as it stood before the latest week
   * passed in — what `rank` moved from.
   *
   * Null when there is no earlier board to have held a place on: the first
   * week of the season, and a member whose first counted week is the latest
   * one. A member who joined mid-season is not shown climbing from a place
   * they never occupied.
   */
  previousRank: number | null;
  totalPoints: number;
  correct: number;
  incorrect: number;
  weeklyWins: number;
  /** Published weeks whose Deadline fell after the member joined and that they made a Pick in. */
  weeksPlayed: number;
  /** Total points divided by weeks played; null before the first week played. */
  averagePoints: number | null;
  /** Sum of tiebreaker errors over completed weeks played. */
  cumulativeTiebreakerError: number;
  /**
   * Mean absolute Tiebreaker Guess miss, over completed weeks the member
   * actually submitted a Guess. Null until there is at least one such week.
   *
   * A skipped Guess is excluded rather than counted as a miss of the full
   * combined score (the substitution `tiebreakerError` makes for scoring) or
   * as a miss of zero — either would move this purely on whether a member
   * bothered to guess, not on how good their guesses are. A Void Tiebreaker
   * Game is excluded the same way it already is from `tiebreakerError`: no
   * combined score exists to have missed.
   *
   * Display-only. Lower is better, the reverse of every other column here,
   * and it does not enter `compareSeason` — `cumulativeTiebreakerError`
   * already is the season tiebreak's closeness figure, and the two answer
   * different questions from the same per-week numbers.
   */
  averageTiebreakerMiss: number | null;
}

export interface SeasonResult {
  weeks: WeekResult[];
  /** The Season board: Weeks 1 to 13 only, so it stands still from Week 13 on. */
  leaderboard: LeaderboardRow[];
  /** The Postseason board: every Week after 13, from zero. Everyone at 0, tied 1st, before one is played. */
  postseason: LeaderboardRow[];
}
