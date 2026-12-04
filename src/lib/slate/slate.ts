/**
 * The Slate: the games a commissioner chooses for a Week, published as a
 * whole. Vocabulary follows GLOSSARY.md: Week, Slate, Game, Tiebreaker Game,
 * Deadline, Void. Every function takes the database first and checks the
 * acting member; the production caller passes Neon, tests pass PGlite.
 */
import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { games, seasons, weeks, type Game, type Season, type Week } from "@/db/schema";
import type { Db } from "@/db/types";
import { weekCandidates, type CandidateGame } from "@/lib/cfbd/candidates";
import type { CfbdClient } from "@/lib/cfbd/types";
import type { Commissioner } from "@/lib/members/authority";
import { Refusal } from "@/lib/refusal";
import { effectiveResult } from "@/lib/results/result";
import { POSTSEASON_FINAL_WEEK } from "@/lib/scoring/stretch";
import type { RainChanceSource } from "@/lib/weather/open-meteo";

export class InvalidSlate extends Refusal {}

/** Thrown when an edit that only an unpublished Slate allows hits a published one. */
export class SlatePublished extends InvalidSlate {
  constructor() {
    super("The slate is published. Void a game instead of removing it.");
  }
}

/** The one Slate view: the Week, its Games in kickoff order, and the effective Deadline. */
export interface Slate {
  week: Week;
  season: Season;
  games: Game[];
  /** Null until the Slate has a Game. */
  deadline: Date | null;
}

/**
 * The last week a season can reach: the Postseason's last, Week 18 (#621).
 * Weeks 15 to 18 read CFBD's postseason by their dates (`cfbdWeekOf`).
 */
export const MAX_WEEK_NUMBER = POSTSEASON_FINAL_WEEK;

/** Every week number a commissioner can open, for the console's chooser. */
export const WEEK_NUMBERS = Array.from({ length: MAX_WEEK_NUMBER }, (_, i) => i + 1);

export function isWeekNumber(weekNumber: number): boolean {
  return Number.isInteger(weekNumber) && weekNumber >= 1 && weekNumber <= MAX_WEEK_NUMBER;
}

/**
 * The `?week=` a screen was asked for, when it is a real week number, and
 * undefined when it is missing or nonsense. Every screen that reads a week out
 * of the URL — the three console pages and the week results screen — takes its
 * answer from here, so a junk parameter lands each of them on their own
 * default rather than on `NaN`.
 */
export function weekParam(param: string | undefined): number | undefined {
  const requested = Number(param);
  return isWeekNumber(requested) ? requested : undefined;
}

async function findActiveSeason(db: Db): Promise<Season | undefined> {
  return db.query.seasons.findFirst({ where: eq(seasons.active, true) });
}

export async function activeSeason(db: Db): Promise<Season> {
  const season = await findActiveSeason(db);
  if (!season) throw new InvalidSlate("There is no active season. Run the seed.");
  return season;
}

/**
 * The Week row for this number in the active season, created on first visit.
 * Callers that already hold the season pass it rather than paying for it again.
 */
export async function openWeek(db: Db, actor: Commissioner, weekNumber: number, inSeason?: Season): Promise<Week> {
  if (!isWeekNumber(weekNumber)) {
    throw new InvalidSlate(`Week must be between 1 and ${MAX_WEEK_NUMBER}.`);
  }
  const season = inSeason ?? (await activeSeason(db));
  const existing = await db.query.weeks.findFirst({
    where: and(eq(weeks.seasonId, season.id), eq(weeks.weekNumber, weekNumber)),
  });
  if (existing) return existing;
  const [created] = await db.insert(weeks).values({ seasonId: season.id, weekNumber }).returning();
  return created;
}

async function loadWeek(db: Db, weekId: number): Promise<Week> {
  const week = await db.query.weeks.findFirst({ where: eq(weeks.id, weekId) });
  if (!week) throw new InvalidSlate("No such week.");
  return week;
}

/**
 * One Game with its Week, or undefined. The Game and its Week are slate
 * vocabulary, so the read lives here; each caller throws its own error class
 * rather than the query being written out again per module.
 */
export async function gameWithWeek(db: Db, gameId: number): Promise<(Game & { week: Week }) | undefined> {
  return db.query.games.findFirst({ where: eq(games.id, gameId), with: { week: true } });
}

async function loadGame(db: Db, gameId: number, weekId?: number): Promise<Game & { week: Week }> {
  const game = await gameWithWeek(db, gameId);
  if (!game) throw new InvalidSlate("That game is not on the slate.");
  if (weekId !== undefined && game.weekId !== weekId) throw new InvalidSlate("That game is not on this slate.");
  return game;
}

/** Key-order-independent JSON, because Postgres jsonb reorders object keys on the way back. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function earliest(slateGames: Game[]): Date | null {
  return slateGames.reduce<Date | null>(
    (min, g) => (min === null || g.kickoff < min ? g.kickoff : min),
    null,
  );
}

/**
 * Before publish the Deadline floats: the earliest kickoff, or an earlier
 * instant a commissioner chose. Publishing freezes it into the Week, and
 * from then on only `setDeadline` can move it, earlier.
 */
function effectiveDeadline(week: Week, slateGames: Game[]): Date | null {
  const first = earliest(slateGames);
  if (week.published) return week.deadline;
  if (first === null) return null;
  return week.deadline && week.deadline < first ? week.deadline : first;
}

/**
 * True for a Week members can see: published, with its Deadline frozen. The
 * two are one condition, stated once so no screen checks half of it.
 */
export function isPublished<W extends Pick<Week, "published" | "deadline">>(week: W): week is W & { deadline: Date } {
  return week.published && week.deadline !== null;
}

/**
 * True once the server clock has reached a published Slate's frozen Deadline:
 * one comparison, so pick entry, the Reveal, and the screens cannot disagree
 * about whether the Week is closed. An unpublished Slate never locks — its
 * Deadline still floats.
 */
export function deadlinePassed(week: Pick<Week, "published" | "deadline">, now: Date): boolean {
  return isPublished(week) && now.getTime() >= week.deadline.getTime();
}

/**
 * Slate order: kickoff, then id. The order the pick flow walks and the order
 * every board reads in, so a screen that loads its Games by hand still shows
 * the same Slate `slateFor` would have handed it.
 */
export function slateOrder(slateGames: Game[]): Game[] {
  return [...slateGames].sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime() || a.id - b.id);
}

function toSlate(week: Week & { season: Season; games: Game[] }): Slate {
  const { season, games: slateGames, ...bare } = week;
  const sorted = slateOrder(slateGames);
  return { week: bare, season, games: sorted, deadline: effectiveDeadline(bare, sorted) };
}

export async function slateFor(db: Db, weekId: number): Promise<Slate> {
  const week = await db.query.weeks.findFirst({ where: eq(weeks.id, weekId), with: { season: true, games: true } });
  if (!week) throw new InvalidSlate("No such week.");
  return toSlate(week);
}

export async function addGame(
  db: Db,
  actor: Commissioner,
  weekId: number,
  candidate: CandidateGame,
  inWeek?: Week,
): Promise<Game> {
  const week = inWeek ?? (await loadWeek(db, weekId));
  if (week.published) throw new SlatePublished();
  const [game] = await db
    .insert(games)
    .values({
      weekId,
      cfbdGameId: candidate.cfbdGameId,
      homeTeamId: candidate.homeTeamId,
      homeTeam: candidate.homeTeam,
      homeRank: candidate.homeRank,
      homeConference: candidate.homeConference,
      awayTeamId: candidate.awayTeamId,
      awayTeam: candidate.awayTeam,
      awayRank: candidate.awayRank,
      awayConference: candidate.awayConference,
      kickoff: candidate.kickoff,
      spread: candidate.spread,
      detail: candidate.detail,
    })
    // The unique index makes a re-add a no-op that still returns the row, so
    // there is no second read and nothing to assert about.
    .onConflictDoUpdate({ target: [games.weekId, games.cfbdGameId], set: { weekId } })
    .returning();
  return game;
}

export async function setTiebreaker(
  db: Db,
  actor: Commissioner,
  weekId: number,
  gameId: number,
  now: Date = new Date(),
): Promise<Week> {
  const game = await loadGame(db, gameId, weekId);
  if (effectiveResult(game, now).phase === "void") throw new InvalidSlate("A void game cannot be the Tiebreaker Game.");
  const [updated] = await db.update(weeks).set({ tiebreakerGameId: gameId }).where(eq(weeks.id, weekId)).returning();
  return updated;
}

/** Publishing freezes the Deadline and makes the Slate visible to members. */
export async function publishSlate(db: Db, actor: Commissioner, weekId: number, now: Date = new Date()): Promise<Slate> {
  const slate = await slateFor(db, weekId);
  if (slate.week.published) return slate;
  if (slate.games.length === 0) throw new InvalidSlate("Add at least one game before publishing.");
  if (slate.week.tiebreakerGameId === null || !slate.games.some((g) => g.id === slate.week.tiebreakerGameId)) {
    throw new InvalidSlate("Flag a Tiebreaker Game before publishing.");
  }
  if (slate.deadline === null || slate.deadline <= now) {
    throw new InvalidSlate("The deadline has already passed; move it or pick later games.");
  }
  await db.update(weeks).set({ published: true, deadline: slate.deadline }).where(eq(weeks.id, weekId));
  return slateFor(db, weekId);
}

/** What members see: the latest published Slate in the active season, or null before one exists. */
export async function publishedSlate(db: Db): Promise<Slate | null> {
  const season = await findActiveSeason(db);
  if (!season) return null;
  // With the season and games on the week row this is the whole Slate. The
  // path runs on every page render and every pick tap, so it reads once.
  const week = await db.query.weeks.findFirst({
    where: and(eq(weeks.seasonId, season.id), eq(weeks.published, true)),
    orderBy: [desc(weeks.weekNumber)],
    with: { season: true, games: true },
  });
  return week ? toSlate(week) : null;
}

/** Weeks that exist for the active season, for the console's week chooser. */
export async function seasonWeeks(db: Db, season: Season): Promise<Week[]> {
  return db.query.weeks.findMany({ where: eq(weeks.seasonId, season.id), orderBy: [asc(weeks.weekNumber)] });
}

/** The week numbers of the active season's published Slates, Deadline passed or not: what "has Week N's slate been published" asks. */
export async function publishedWeekNumbers(db: Db, season: Season): Promise<number[]> {
  const rows = await db
    .select({ weekNumber: weeks.weekNumber })
    .from(weeks)
    .where(and(eq(weeks.seasonId, season.id), eq(weeks.published, true)))
    .orderBy(asc(weeks.weekNumber));
  return rows.map((w) => w.weekNumber);
}

/**
 * The Week a console page opens on when the commissioner did not ask for one:
 * the latest published Week, else the latest that exists, else 1. Stated here
 * rather than in the route so every console page lands on the same Week for
 * the same season.
 */
export function defaultWeekNumber(existing: Week[]): number {
  return existing.filter((w) => w.published).at(-1)?.weekNumber ?? existing.at(-1)?.weekNumber ?? 1;
}

/** The Week a console page is showing, with everything a page needs to draw around it. */
export interface ConsoleWeek {
  season: Season;
  /** The chooser's Weeks: those that exist, plus the one just opened. */
  weeks: Week[];
  week: Week;
  slate: Slate;
}

/**
 * The one answer to "which Week is this console page on". `requested` is the
 * raw `?week=` (or a number); a missing or junk value falls to
 * `defaultWeekNumber`. The Week row is created on first visit, and the chooser
 * includes it even though `seasonWeeks` was read before it existed.
 */
export async function consoleWeek(
  db: Db,
  actor: Commissioner,
  requested: string | number | undefined,
): Promise<ConsoleWeek> {
  const season = await activeSeason(db);
  const existing = await seasonWeeks(db, season);
  const number = (typeof requested === "number" ? requested : weekParam(requested)) ?? defaultWeekNumber(existing);
  const week = await openWeek(db, actor, number, season);
  const weeks = existing.some((w) => w.id === week.id) ? existing : [...existing, week];
  return { season, weeks, week, slate: await slateFor(db, week.id) };
}

/**
 * Moves the Deadline earlier. Before publish it may sit anywhere at or before
 * the earliest kickoff; after publish it may only move earlier than it is.
 */
export async function setDeadline(db: Db, actor: Commissioner, weekId: number, at: Date): Promise<Slate> {
  if (Number.isNaN(at.getTime())) throw new InvalidSlate("That is not a valid time.");
  const slate = await slateFor(db, weekId);
  const ceiling = slate.week.published ? slate.week.deadline : earliest(slate.games);
  if (ceiling === null) throw new InvalidSlate("Add a game before setting the deadline.");
  const tooLate = slate.week.published ? at >= ceiling : at > ceiling;
  if (tooLate) {
    throw new InvalidSlate("The deadline can only move earlier, never later than the first kickoff.");
  }
  await db.update(weeks).set({ deadline: at }).where(eq(weeks.id, weekId));
  return slateFor(db, weekId);
}

/** Unpublished slates are freely editable; a published game can only be voided. */
export async function removeGame(db: Db, actor: Commissioner, gameId: number): Promise<void> {
  const game = await loadGame(db, gameId);
  if (game.week.published) throw new SlatePublished();
  if (game.week.tiebreakerGameId === gameId) {
    await db.update(weeks).set({ tiebreakerGameId: null }).where(eq(weeks.id, game.weekId));
  }
  await db.delete(games).where(eq(games.id, gameId));
}

/**
 * Re-reads the week from CollegeFootballData and updates each slate game's
 * kickoff, pick-screen detail, spread and ranks, published or not: the spread
 * and ranks are display-only and nothing scores from them. A game freezes at
 * its own kickoff and is left alone after it, so a run on Sunday cannot put
 * the new poll's ranks or a closing line on Saturday's finals — unless the
 * feed has no word of it starting and now gives a later kickoff: a postponed
 * game is upcoming again and refreshes whole. Games stay on
 * the slate whatever the feed says; the Deadline is never touched here.
 * Returns how many games changed.
 *
 * Takes a `Commissioner` it never reads: the write itself carries no actor
 * to log (it patches columns from the feed, not a commissioner's decision),
 * but the console button that reaches it is the only thing guarding it, so
 * the brand is the guard now rather than a `requireConsole()` result
 * `refreshSlate` used to discard. The daily cron reaches the same refresh
 * through `refreshUpcomingSlates`, which has no commissioner to brand.
 */
export async function refreshFromFeed(
  db: Db,
  actor: Commissioner,
  cfbd: CfbdClient,
  weekId: number,
  rain: RainChanceSource,
  now: Date = new Date(),
): Promise<number> {
  return refreshWeek(db, cfbd, await slateFor(db, weekId), rain, now);
}

/**
 * A game the refresh still reads: not yet kicked off, or past its kickoff with
 * no word from the feed (`due`), which is how a postponed game looks until its
 * new time is read. A game the feed has started, finished or a commissioner
 * has settled is frozen.
 */
function stillOpen(game: Game, now: Date): boolean {
  return game.kickoff > now || effectiveResult(game, now).phase === "due";
}

async function refreshWeek(db: Db, cfbd: CfbdClient, slate: Slate, rain: RainChanceSource, now: Date): Promise<number> {
  const open = slate.games.filter((game) => stillOpen(game, now));
  if (open.length === 0) return 0;
  const feed = await weekCandidates(cfbd, { year: slate.season.year, week: slate.week.weekNumber }, rain);
  const byId = new Map(feed.map((c) => [c.cfbdGameId, c]));
  return applyGamePatches(db, open, (game) => {
    const fresh = byId.get(game.cfbdGameId);
    if (!fresh) return null;
    // Past its kickoff, a game is only refreshed when the feed has moved it
    // later: rescheduled, it has not been played, so it is upcoming again.
    if (game.kickoff <= now && fresh.kickoff <= now) return null;
    // The feed's detail and ranks are by side: turn the row first, or they land on the other team (#645).
    const patch: Partial<typeof games.$inferInsert> = feedSidesSwap(game, fresh.homeTeamId, fresh.awayTeamId) ?? {};
    const row = { ...game, ...patch };
    if (fresh.kickoff.getTime() !== row.kickoff.getTime()) patch.kickoff = fresh.kickoff;
    if (canonical(fresh.detail) !== canonical(row.detail)) patch.detail = fresh.detail;
    if (fresh.spread !== row.spread) patch.spread = fresh.spread;
    if (fresh.homeRank !== row.homeRank) patch.homeRank = fresh.homeRank;
    if (fresh.awayRank !== row.awayRank) patch.awayRank = fresh.awayRank;
    return patch;
  }, now);
}

/** One Week's part of a daily refresh: how many games moved, or why the feed would not answer. */
export type WeekRefresh = { weekNumber: number; changed: number } | { weekNumber: number; error: string };

/**
 * The daily cron's refresh: `refreshFromFeed` over every Week of the active
 * season that still has a game not yet kicked off, or one past its kickoff
 * the feed has said nothing of (it may have been postponed), so a published slate's
 * detail, spread and ranks keep up with the feed until each game's kickoff
 * rather than showing the day the slate was built. One `weekCandidates`
 * fan-out per Week. Each Week fails alone: a feed error on one leaves the
 * others refreshed.
 *
 * Takes no actor, like `ingestResults`: the cron has no commissioner to brand.
 */
export async function refreshUpcomingSlates(
  db: Db,
  cfbd: CfbdClient,
  rain: RainChanceSource,
  now: Date = new Date(),
): Promise<WeekRefresh[]> {
  const season = await findActiveSeason(db);
  if (!season) return [];
  const all = await db.query.weeks.findMany({
    where: eq(weeks.seasonId, season.id),
    orderBy: [asc(weeks.weekNumber)],
    with: { season: true, games: true },
  });
  const upcoming = all.map(toSlate).filter((slate) => slate.games.some((game) => stillOpen(game, now)));
  return Promise.all(
    upcoming.map(async (slate): Promise<WeekRefresh> => {
      const weekNumber = slate.week.weekNumber;
      try {
        return { weekNumber, changed: await refreshWeek(db, cfbd, slate, rain, now) };
      } catch (error) {
        return { weekNumber, error: error instanceof Error ? error.message : String(error) };
      }
    }),
  );
}

/**
 * Writes one patch per slate game, skipping the games `patchOf` returns null
 * or nothing for. The rows are independent, so the whole pass costs one round
 * trip rather than one per game — which is the reason this is shared: every
 * feed reconciliation in the app walks a slate and patches what moved, and a
 * copy of the loop that awaits inside it pays a round trip per game instead.
 * Returns how many games changed.
 */
export async function applyGamePatches(
  db: Db,
  slateGames: Game[],
  patchOf: (game: Game) => Partial<typeof games.$inferInsert> | null,
  updatedAt: Date,
): Promise<number> {
  const updates: Promise<unknown>[] = [];
  for (const game of slateGames) {
    const patch = patchOf(game);
    if (patch === null || Object.keys(patch).length === 0) continue;
    updates.push(db.update(games).set({ ...patch, updatedAt }).where(eq(games.id, game.id)));
  }
  await Promise.all(updates);
  return updates.length;
}

/**
 * The patch that turns a row around when the feed now lists its two teams the
 * other way round, else null. CFBD does this to neutral-site games: the Big
 * Ten Championship went on the Week 14 slate with UCLA at home and the feed
 * later made Indiana the home side (#645). Every feed read here is placed by
 * side, never by team: the refresh's detail and ranks, the scoreboard's
 * points, the live plays' score, the box score's `homeAway`. So a row has to
 * keep the feed's home side, or the finals score backwards.
 *
 * Swaps every paired column: team, rank, conference, scores, override scores
 * and the side with the ball. `liveFeed` is left alone: a pass that reads the
 * feed writes it fresh for a game under way and nulls it otherwise. Picks and
 * Locks hold a team id and Tiebreaker Guesses a total, so none of them move.
 */
export function feedSidesSwap(
  game: Game,
  feedHomeId: number,
  feedAwayId: number,
): Partial<typeof games.$inferInsert> | null {
  if (feedHomeId !== game.awayTeamId || feedAwayId !== game.homeTeamId) return null;
  return {
    homeTeamId: game.awayTeamId,
    homeTeam: game.awayTeam,
    homeRank: game.awayRank,
    homeConference: game.awayConference,
    awayTeamId: game.homeTeamId,
    awayTeam: game.homeTeam,
    awayRank: game.homeRank,
    awayConference: game.homeConference,
    homeScore: game.awayScore,
    awayScore: game.homeScore,
    overrideHomeScore: game.overrideAwayScore,
    overrideAwayScore: game.overrideHomeScore,
    possession: game.possession === "home" ? "away" : game.possession === "away" ? "home" : null,
  };
}

/** The row as it stands once `feedSidesSwap`'s patch, if any, is applied. */
export function onFeedSides(game: Game, feedHomeId: number, feedAwayId: number): Game {
  const swap = feedSidesSwap(game, feedHomeId, feedAwayId);
  return swap ? { ...game, ...swap } : game;
}

/**
 * Adding a game from the console: the candidate must still be in the feed for
 * the week, so the rule lives here with `addGame` rather than in the action.
 */
export async function addGameFromFeed(
  db: Db,
  actor: Commissioner,
  cfbd: CfbdClient,
  weekId: number,
  cfbdGameId: number,
  rain: RainChanceSource,
): Promise<Game> {
  const slate = await slateFor(db, weekId);
  const feed = await weekCandidates(cfbd, { year: slate.season.year, week: slate.week.weekNumber }, rain);
  const candidate = feed.find((c) => c.cfbdGameId === cfbdGameId);
  if (!candidate) throw new InvalidSlate("That game is no longer in the feed.");
  return addGame(db, actor, weekId, candidate, slate.week);
}
