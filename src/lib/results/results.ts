/**
 * Results, read back: the Reveal that grades everyone's picks once the
 * Deadline has passed, the Weekly Scores and the Leaderboard built from it,
 * and what the results console shows. Writing a result — the feed, a Result
 * Override, a Void — is `./writes`. Vocabulary follows GLOSSARY.md. Every
 * function takes the database first; `now` is the server clock, injected so
 * tests can sit anywhere in the week.
 */
import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  games,
  members,
  resultAudits,
  weeks,
  type Game,
  type ResultAuditKind,
  type Season,
  type Week,
} from "@/db/schema";
import type { Db } from "@/db/types";
import { groupBoard, type BoardMember } from "@/lib/groups/memberships";
import type { SlateGame } from "@/lib/history/seasons";
import type { Commissioner } from "@/lib/members/authority";
import { seasonEntries, weekEntries } from "@/lib/picks/picks";
import { plural } from "@/lib/plural";
import { regularSeasonChampions, scoreSeason, scoreWeek, stretchOf, type ChampionCandidate, type Stretch } from "@/lib/scoring";
import type * as engine from "@/lib/scoring/types";
import {
  toGameView,
  toMemberJson,
  toWeekJson,
  type GameView,
  type WeekJson,
} from "@/lib/slate/json";
import {
  activeSeason,
  consoleWeek,
  deadlinePassed,
  slateOrder,
  type Slate,
} from "@/lib/slate/slate";
import {
  clockLabel,
  effectiveResult,
  type GameResult,
  type LiveScore,
  type ResultLabel,
  REVIEW_AFTER_MS,
  underway,
} from "./result";
import { toEngineMember, toEngineWeek } from "./engine";
import type {
  LeaderboardRow,
  RegularSeasonChampion,
  Reveal,
  RevealPick,
  ScoredMember,
  WeeklyScore,
  WeeklyWin,
} from "./json";

export { clockLabel, effectiveResult, REVIEW_AFTER_MS, underway };
export type { GameResult, LiveScore, ResultLabel };

/** True for an under-way game whose kickoff was long enough ago that a final should exist by now. */
export function needsReview(game: Game, now: Date): boolean {
  return underway(effectiveResult(game, now)) && game.kickoff.getTime() + REVIEW_AFTER_MS <= now.getTime();
}

/**
 * What the results console says when games are overdue for a commissioner's
 * attention. The count, the hours `REVIEW_AFTER_MS` works out to, and the
 * sentence's subject with its plural already decided — a screen should not be
 * dividing by 3,600,000 or choosing between "is" and "are" in JSX.
 *
 * Null when nothing is overdue, so the notice is one condition on the screen.
 */
export interface ReviewNotice {
  count: number;
  hours: number;
  /** "One game is", "3 games are". */
  subject: string;
}

export function reviewNotice(slateGames: Game[], now: Date): ReviewNotice | null {
  const count = slateGames.filter((game) => needsReview(game, now)).length;
  if (count === 0) return null;
  return {
    count,
    hours: REVIEW_AFTER_MS / 3600_000,
    subject: count === 1 ? "One game is" : `${plural(count, "game")} are`,
  };
}

export interface ResultAudit {
  id: number;
  gameId: number;
  awayTeam: string;
  homeTeam: string;
  kind: ResultAuditKind;
  previousValue: string | null;
  newValue: string | null;
  note: string | null;
  changedBy: number;
  changedByName: string;
  changedAt: Date;
}

/** The week's result changes, oldest first, for the console. */
export async function resultAuditsFor(db: Db, actor: Commissioner, weekId: number): Promise<ResultAudit[]> {
  return db
    .select({
      id: resultAudits.id,
      gameId: resultAudits.gameId,
      awayTeam: games.awayTeam,
      homeTeam: games.homeTeam,
      kind: resultAudits.kind,
      previousValue: resultAudits.previousValue,
      newValue: resultAudits.newValue,
      note: resultAudits.note,
      changedBy: resultAudits.changedBy,
      changedByName: members.displayName,
      changedAt: resultAudits.changedAt,
    })
    .from(resultAudits)
    .innerJoin(games, eq(resultAudits.gameId, games.id))
    .innerJoin(members, eq(resultAudits.changedBy, members.id))
    .where(eq(games.weekId, weekId))
    .orderBy(asc(resultAudits.changedAt), asc(resultAudits.id));
}

/** A row of the override table: the shared pair, plus the one thing only this table asks. */
export interface ResultRow extends GameView {
  /** Pending long enough after kickoff that a commissioner should look. */
  review: boolean;
}

/** Everything `/console/results` renders, from one composition. */
export interface ResultsConsole {
  year: number;
  /** The Week on screen, created if this is the first visit to it. */
  week: WeekJson;
  /** Every Week the season has, in order, for the chooser. */
  weeks: WeekJson[];
  /** The slate in kickoff order. Empty when the Week has no games. */
  rows: ResultRow[];
  /** Null when nothing is overdue. */
  review: ReviewNotice | null;
  /**
   * When member traffic last claimed the stale gate for this Week, which is
   * the only thing that writes `weeks.scoreboard_fetched_at`. Null before the
   * first claim. A commissioner's "Check the feed now" pulls the feed without
   * claiming the gate, so it deliberately does not move this — the screen says
   * whose pull it reports.
   */
  feedCheckedAt: Date | null;
  log: ResultAudit[];
}

/**
 * The results console's Week, composed once. `currentWeek` did this for the
 * member screens; the console never got it, and its page was five sequential
 * reads with the row adapter hand-rolled underneath them — `toGameJson`
 * applied and bypassed on adjacent lines, over a shape `revealFrom` already
 * built. This is that shape, for the one screen that was still building it.
 *
 * `weekNumber` is the `?week=` a commissioner asked for; leave it undefined
 * and `consoleWeek` opens on the default Week, the same one every console page does.
 */
export async function resultsConsole(
  db: Db,
  actor: Commissioner,
  weekNumber: number | undefined,
  now: Date = new Date(),
): Promise<ResultsConsole> {
  const { season, weeks, slate } = await consoleWeek(db, actor, weekNumber);
  const log = await resultAuditsFor(db, actor, slate.week.id);
  return {
    year: season.year,
    week: toWeekJson(slate.week),
    weeks: weeks.map(toWeekJson),
    rows: slate.games.map((game) => ({ ...toGameView(game, now), review: needsReview(game, now) })),
    review: reviewNotice(slate.games, now),
    feedCheckedAt: slate.week.scoreboardFetchedAt,
    log,
  };
}

/** One Week graded: what a week-results screen renders, without the board. */
export interface GradedWeek {
  week: Week;
  /** Every non-void game is final. A Weekly Win counts toward the season only when true. */
  complete: boolean;
  /**
   * Everyone on the Week's board, in finish order: Played Weeks first, then
   * points, then Tiebreaker Guess closeness. A member who made no Pick is here
   * at zero with `played` false rather than missing, so the week shows who sat
   * it out; the season counts only the played rows.
   */
  scores: WeeklyScore[];
  /** Null when nobody *played* the week. */
  weeklyWin: WeeklyWin | null;
}

/** A Week graded, with the Reveal board built from the same scoring pass. */
export interface GradedWeekResult extends GradedWeek {
  reveal: Reveal;
}

/** The season graded: the Leaderboard, and every played Week behind it. */
export interface SeasonResult {
  season: Season;
  /** Published Weeks whose Deadline has passed and in which someone on the group's board made a Pick, in week order. */
  weeks: GradedWeek[];
  /** The Season board: Weeks 1 to 13, standing still from then on. */
  leaderboard: LeaderboardRow[];
  /** The Postseason board: the Weeks after 13, from zero, so everyone is at 0, tied 1st, until one is played. */
  postseason: LeaderboardRow[];
  /** A Postseason Week is published, played or not: the Leaderboard offers, and opens on, the Postseason board. */
  postseasonOpen: boolean;
  /** Null until Week 13 is settled. */
  champion: RegularSeasonChampion | null;
}

/** The member rows a graded read joins against, keyed the way the engine names them. */
function memberIndex(rows: readonly BoardMember[]): Map<string, ScoredMember> {
  return new Map(rows.map((m) => [String(m.id), toMemberJson(m.member)]));
}

function toWeeklyScore(score: engine.WeeklyScore, byId: Map<string, ScoredMember>): WeeklyScore {
  const { lock } = score;
  return {
    member: byId.get(score.memberId)!,
    played: score.played,
    place: score.place,
    points: score.points,
    maxPoints: score.maxPoints,
    correct: score.correct,
    incorrect: score.incorrect,
    pending: score.pending,
    lockGameId: lock === null ? null : Number(lock.gameId),
    lockDropped: lock !== null && lock.dropped,
    tiebreakerGuess: score.tiebreakerGuess,
    tiebreakerError: score.tiebreakerError,
  };
}

/** One Week as a graded read model. Assembled here so `weekResult` and `seasonResult` cannot disagree. */
function toGradedWeek(week: Week, graded: engine.WeekResult, byId: Map<string, ScoredMember>): GradedWeek {
  return {
    week,
    complete: graded.complete,
    scores: graded.scores.map((s) => toWeeklyScore(s, byId)),
    weeklyWin: toWeeklyWin(graded.weeklyWin, byId),
  };
}

function toWeeklyWin(win: engine.WeeklyWin | null, byId: Map<string, ScoredMember>): WeeklyWin | null {
  if (win === null) return null;
  const member = (id: string) => byId.get(id)!;
  return {
    winners: win.winners.map(member),
    points: win.points,
    decidedBy: win.decidedBy,
    contenders: win.contenders.map(member),
  };
}

/**
 * The board, from a grading that has already happened. Each member's picks
 * are indexed once, so a game's row is a lookup per member rather than a scan
 * of that member's whole week.
 */
function revealFrom(slate: Slate, rows: readonly BoardMember[], graded: engine.WeekResult, now: Date): Reveal {
  const scoreOf = new Map(graded.scores.map((s) => [s.memberId, s]));
  const board = rows.map((member) => {
    const score = scoreOf.get(String(member.id));
    return {
      member,
      // The engine already decided the Lock was dropped; the board reads that rather than re-deriving it.
      droppedGameId: score?.lock?.dropped ? score.lock.gameId : null,
      picks: new Map((score?.picks ?? []).map((p) => [p.gameId, p])),
    };
  });
  return {
    week: toWeekJson(slate.week),
    year: slate.season.year,
    members: rows.map((row) => toMemberJson(row.member)),
    games: slate.games.map((game) => {
      const gameId = String(game.id);
      const picks: RevealPick[] = [];
      for (const { member, droppedGameId, picks: byGame } of board) {
        const pick = byGame.get(gameId);
        if (!pick || pick.team === null) continue;
        picks.push({
          memberId: member.id,
          teamId: Number(pick.team),
          outcome: pick.outcome,
          // Dropped first: a Void game is the one case where the engine's
          // `locked` and the board's own column could otherwise both speak.
          lock: droppedGameId === gameId ? "dropped" : pick.locked ? "counts" : null,
          points: pick.points,
        });
      }
      return { ...toGameView(game, now), picks };
    }),
  };
}

/**
 * One Week graded, in a single scoring pass: the Reveal board, everyone's
 * Weekly Score, and the Weekly Win. The pass produces all three, so a screen
 * that shows the board and the score is one read, not two gradings that could
 * disagree.
 *
 * Takes the Slate the caller already holds rather than a week id, for the
 * reason `pickSheet` does: a visit after the Deadline may pull the feed
 * first, and the board must grade the rows that pull left behind, not a
 * third re-read of them.
 *
 * Refused before the Deadline (see `weekEntries`), for everyone — the grading
 * itself takes no actor, because nothing here turns on who is asking: a
 * board's Deadline gate is not keyed to a caller, commissioner included.
 */
export async function weekResult(
  db: Db,
  groupId: number,
  slate: Slate,
  now: Date = new Date(),
): Promise<GradedWeekResult> {
  // The group's roster is read once and handed to both the picks reader and the
  // engine adapter, so the read path's rule and the engine's cannot be given
  // different dates for the same person. It replaces the `joinedOrder` read
  // this used to do over every member in the app.
  const group = await groupBoard(db, groupId);
  const { entries } = await weekEntries(db, slate, { board: group }, now);
  const rows = entries.map((entry) => entry.member);
  const graded = scoreWeek(slate.season.rules, toEngineWeek(slate.week, slate.games, entries, now), rows.map(toEngineMember));
  return gradedWeekResult(slate, rows, graded, now);
}

/** One graded Week and its Reveal, from a grading that has already happened. */
function gradedWeekResult(
  slate: Slate,
  rows: readonly BoardMember[],
  graded: engine.WeekResult,
  now: Date,
): GradedWeekResult {
  return { ...toGradedWeek(slate.week, graded, memberIndex(rows)), reveal: revealFrom(slate, rows, graded, now) };
}

/**
 * The Weeks a season counts, in week order: published, and past their
 * Deadline on the server clock.
 *
 * Both halves matter, and both are easy to lose. An unpublished Week has no
 * frozen Deadline and no Slate anyone has seen. A published Week still open
 * scores zero for everyone, and counting it would drag every average down as
 * a week played (see `@/lib/scoring`) — and `weekEntries` would refuse the read
 * anyway, because the Reveal is what the Deadline gates.
 *
 * Stated once here, and read only through `groupWeeks`, which narrows it to
 * the Weeks one group played: the Leaderboard adds those up and the Reveal
 * offers exactly those. The same read says whether a Postseason Week is
 * published yet, which no played Week can say before its Deadline.
 */
async function playedWeeks(db: Db, season: Season, now: Date = new Date()) {
  const published = await db.query.weeks.findMany({
    where: and(eq(weeks.seasonId, season.id), eq(weeks.published, true)),
    orderBy: [asc(weeks.weekNumber)],
  });
  return {
    played: published.filter((w) => deadlinePassed(w, now)),
    // From the Postseason's first publish, before anyone has played it (#610).
    postseasonOpen: published.some((w) => stretchOf(w.weekNumber) === "postseason"),
  };
}

/** One grading pass over the season, before it is cut into the views screens ask for. */
interface SeasonPass {
  season: Season;
  played: Week[];
  /** Every member the pass graded: `group`'s active members plus anyone since deactivated who still has Picks. */
  rows: BoardMember[];
  graded: engine.SeasonResult;
  postseasonOpen: boolean;
  champion: { memberIds: string[]; points: number; corrected: boolean } | null;
}

/**
 * `playedWeeks` as one group played them: each Week with its games and its
 * board, less any Week in which nobody on that board made a Pick (#332).
 *
 * `playedWeeks` is the Season's answer, and #132's rule is a member's, so a
 * Week the site played can still be one this group sat out entirely. Such a
 * Week counts for nobody here, so dropping it moves no season number; keeping
 * it gave the Leaderboard a Week tile with no one on it, a Reveal with nothing
 * to reveal, and movement arrows measured across a Week that changed nothing.
 * It is dropped before grading so the engine's "latest week" is the group's.
 *
 * The board is `seasonEntries`', roster already applied, so a person who
 * picked in another group — or here before they joined — does not make the
 * Week this group's.
 */
async function groupWeeks(db: Db, season: Season, group: readonly BoardMember[], now: Date) {
  const { played, postseasonOpen } = await playedWeeks(db, season, now);
  const weekIds = played.map((w) => w.id);
  const gameRows = weekIds.length ? await db.query.games.findMany({ where: inArray(games.weekId, weekIds) }) : [];
  const weekGames = played.map((week) => ({
    week,
    games: slateOrder(gameRows.filter((g) => g.weekId === week.id)),
  }));
  const boards = await seasonEntries(db, group, weekGames, now);
  return {
    weekGames: weekGames.filter(({ week }) => boards.get(week.id)!.some((entry) => entry.picks.length > 0)),
    boards,
    postseasonOpen,
  };
}

/** The Weeks `groupId` played, in week order: what its Reveal offers. See `groupWeeks`. */
export async function groupPlayedWeeks(db: Db, groupId: number, season: Season, now: Date = new Date()): Promise<Week[]> {
  const { weekGames } = await groupWeeks(db, season, await groupBoard(db, groupId), now);
  return weekGames.map(({ week }) => week);
}

/**
 * A Game as the feed had it: a Result Override standing over the feed's own
 * final is set aside. One standing over no final at all is kept, since it
 * filled in a result the feed never gave rather than correcting one.
 */
function asTheFeedHadIt(game: Game): Game {
  const feedFinal = game.status === "final" && game.homeScore !== null && game.awayScore !== null;
  return feedFinal ? { ...game, overrideHomeScore: null, overrideAwayScore: null } : game;
}

/**
 * The reads behind one season's grading for a group, and the grading itself
 * as a function of how each Game is taken, so a second pass on the feed's own
 * finals costs no further reads.
 */
async function seasonGrader(db: Db, groupId: number, now: Date, inSeason?: Season) {
  // Neither read depends on the other, so the board waits for one round trip.
  const [season, group] = await Promise.all([inSeason ?? activeSeason(db), groupBoard(db, groupId)]);
  const { weekGames, boards, postseasonOpen } = await groupWeeks(db, season, group, now);
  const played = weekGames.map(({ week }) => week);
  // `seasonEntries` has already applied `roster` a Week at a time, so this is not a
  // fourth answer to who is on the board — it is the season-wide superset of those
  // boards, within this group: its active members plus anyone since deactivated
  // who still has Picks, so the grading has a name for every id it hands back,
  // and an empty season is a table of zeroes rather than an empty screen.
  // The same rule, a stretch at a time, says who has a row on each of the two
  // Leaderboards: someone who left during the regular season is not on the
  // Postseason board at zero.
  const onABoardIn = (stretch: Stretch) =>
    new Set(
      weekGames
        .filter(({ week }) => stretchOf(week.weekNumber) === stretch)
        .flatMap(({ week }) => boards.get(week.id)!.map((m) => String(m.member.id))),
    );
  const onABoard = { season: onABoardIn("season"), postseason: onABoardIn("postseason") };
  const rows = group.filter((m) => m.active || onABoard.season.has(String(m.id)) || onABoard.postseason.has(String(m.id)));
  const engineMembers = rows.map(toEngineMember);
  const stillIn = new Set(rows.filter((m) => m.active).map((m) => String(m.id)));
  const grade = (gameOf: (game: Game) => Game) =>
    scoreSeason(
      season.rules,
      weekGames.map(({ week, games: slateGames }) => toEngineWeek(week, slateGames.map(gameOf), boards.get(week.id)!, now)),
      engineMembers,
      (member, stretch) => stillIn.has(member.id) || onABoard[stretch].has(member.id),
    );

  const candidates: ChampionCandidate[] = rows.map((m, i) => ({ ...engineMembers[i], active: m.active }));
  const slateGames = weekGames.flatMap(({ games: slate }) => slate);
  return { season, played, rows, postseasonOpen, candidates, grade, slateGames };
}

async function gradeSeason(db: Db, groupId: number, now: Date): Promise<SeasonPass> {
  const { season, played, rows, postseasonOpen, candidates, grade } = await seasonGrader(db, groupId, now);
  const graded = grade((game) => game);
  const crowned = regularSeasonChampions(graded, candidates);
  if (crowned.length === 0) return { season, played, rows, graded, postseasonOpen, champion: null };
  // Only once there is a champion is the season graded a second time, on the
  // feed's finals, to see whether a correction is what crowned them.
  const fed = regularSeasonChampions(grade(asTheFeedHadIt), candidates).map((row) => row.memberId);
  const memberIds = crowned.map((row) => row.memberId);
  const corrected = fed.length !== memberIds.length || fed.some((id) => !memberIds.includes(id));
  return { season, played, rows, graded, postseasonOpen, champion: { memberIds, points: crowned[0].totalPoints, corrected } };
}

/** One season as a group played it, in the shape `history/seasons` takes. */
export interface GroupSeasonGrading {
  year: number;
  /** The group's grading, of the Weeks it played whose Deadline has passed. */
  graded: engine.SeasonResult;
  /** Everyone graded, and whether they are still in the group. */
  candidates: ChampionCandidate[];
  /** Each graded member by the engine's id. */
  named: Map<string, ScoredMember>;
  /** Each graded Game by the engine's id, with its team names and pregame win probability. */
  games: Map<string, SlateGame>;
}

/**
 * Any season graded for `groupId`, not only the active one: History & Records
 * reads every season this way and crowns each through `regularSeasonChampions`
 * itself. One pass on the effective results, the Leaderboard's.
 */
export async function groupSeasonGrading(db: Db, groupId: number, season: Season, now: Date = new Date()): Promise<GroupSeasonGrading> {
  const { rows, candidates, grade, slateGames } = await seasonGrader(db, groupId, now, season);
  const games = new Map(
    slateGames.map((g): [string, SlateGame] => [
      String(g.id),
      { homeTeam: String(g.homeTeamId), home: g.homeTeam, away: g.awayTeam, homeWp: g.detail?.homeWp ?? null },
    ]),
  );
  return { year: season.year, graded: grade((game) => game), candidates, named: memberIndex(rows), games };
}

/** The Leaderboard and the played Weeks, as the read models screens take. */
function seasonView({ season, played, rows, graded, postseasonOpen, champion }: SeasonPass): SeasonResult {
  const byId = memberIndex(rows);
  const stillIn = new Set(rows.filter((m) => m.active).map((m) => m.id));
  // The engine answers in week numbers, which are unique within a season; nothing here leans on read order.
  const weekOf = new Map(played.map((w) => [w.weekNumber, w]));
  const toRow = ({ memberId, ...rest }: engine.LeaderboardRow): LeaderboardRow => ({
    member: byId.get(memberId)!,
    active: stillIn.has(Number(memberId)),
    ...rest,
  });
  return {
    season,
    weeks: graded.weeks.map((result) => toGradedWeek(weekOf.get(result.weekNumber)!, result, byId)),
    leaderboard: graded.leaderboard.map(toRow),
    postseason: graded.postseason.map(toRow),
    postseasonOpen,
    champion: champion && {
      members: champion.memberIds.map((id) => byId.get(id)!),
      points: champion.points,
      corrected: champion.corrected,
    },
  };
}

/**
 * The season graded: the Leaderboard and every Week behind it, from one
 * `scoreSeason` pass over rows read in a fixed number of round trips. Only
 * published Weeks whose Deadline has passed, and that the group played
 * (`groupWeeks`), count — a published Week still open scores zero for
 * everyone and would drag every average down as a week played (see
 * `@/lib/scoring`).
 *
 * Every active member gets a Leaderboard row, including before the first
 * Deadline of the season: an empty season is a table of zeroes, not an empty
 * screen.
 */
export async function seasonResult(db: Db, groupId: number, now: Date = new Date()): Promise<SeasonResult> {
  return seasonView(await gradeSeason(db, groupId, now));
}
