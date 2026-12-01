/**
 * What the Leaderboard's Week strip shows (#243, boards 7, 9 and 11 of the
 * #177 canvas): which view is selected, and one tile per view. Pure, so the
 * default-selection rule and the labels are held to the ticket by a test
 * rather than by eye.
 */
import { underway, type GameResult } from "@/lib/results/result";
import type { GradedWeek } from "@/lib/results/results";
import type { LeaderboardRow } from "@/lib/results/json";
import { ordinal, seasonStatusLabel } from "@/lib/results/summary";
import { plural } from "@/lib/plural";
import { REGULAR_SEASON_FINAL_WEEK, stretchOf, type Stretch } from "@/lib/scoring";
import { weekParam } from "@/lib/slate/slate";

/** `?week=season` names the Season view outright; without it, a live Week would take the default back. */
export const SEASON_PARAM = "season";
/** `?week=postseason` names the Postseason board the same way (#610). */
export const POSTSEASON_PARAM = "postseason";

/** What the Leaderboard has on screen: one played Week's standings, or one of the two boards. */
export type View = GradedWeek | Stretch;

/**
 * The Week still being played: the latest played Week while any of its
 * non-void games is live or still to kick off. Only the latest, so an old Week
 * stuck on a game the feed never completed cannot take over the default.
 */
export function weekInProgress(played: readonly GradedWeek[]): GradedWeek | null {
  const latest = played[played.length - 1];
  return latest && !latest.complete ? latest : null;
}

/**
 * The view on screen. `?week=` wins when it names a board on offer or a played
 * Week; otherwise the Week in progress, otherwise the Postseason board once a
 * Postseason Week is published (`postseasonOpen`), and Season before that.
 */
export function selectedView(played: readonly GradedWeek[], param: string | undefined, postseasonOpen: boolean): View {
  if (param === SEASON_PARAM) return "season";
  if (param === POSTSEASON_PARAM && postseasonOpen) return "postseason";
  const requested = weekParam(param);
  return played.find((w) => w.week.weekNumber === requested) ?? weekInProgress(played) ?? (postseasonOpen ? "postseason" : "season");
}

/** The played Weeks that count on one board, in week order. */
export function boardWeeks(played: readonly GradedWeek[], board: Stretch): GradedWeek[] {
  return played.filter((w) => stretchOf(w.week.weekNumber) === board);
}

/**
 * How far a board has got, for the header: "through Week 13", "Week 14 in
 * progress". The Postseason board is "before Week 14" until its first Week is
 * played, the number worked out from the regular season's last Week so the
 * copy holds none, and short enough for the header's one-line sub-line at 360px.
 */
export function boardStatusLabel(board: Stretch, weeks: readonly GradedWeek[]): string {
  const latest = weeks[weeks.length - 1];
  if (!latest && board === "postseason") return `before Week ${REGULAR_SEASON_FINAL_WEEK + 1}`;
  return seasonStatusLabel(latest);
}

/**
 * The Week a board's arrows are measured from: the one before its latest. With
 * one Week played there is no earlier board, so no arrows to explain.
 */
export function movedSince(weeks: readonly GradedWeek[]): number | null {
  return weeks.length > 1 ? weeks[weeks.length - 2].week.weekNumber : null;
}

export interface StripTile {
  key: string;
  /** A board's tile, Season or Postseason: wider than a Week and titled in small type. */
  season: boolean;
  href: string;
  /** "2026" over a board, "Wk" over a Week. */
  caption: string;
  /** "Season", "Postseason", or the Week's number. */
  title: string;
  /** The viewer's place on that board under a board's tile, "3rd"; null on a Week, which shows no score. */
  place: string | null;
  won: boolean;
  live: boolean;
  current: boolean;
  label: string;
}

/**
 * Postseason first once it is published, then Season, then every played Week
 * newest first. `boards.postseason` is null until then, which leaves its tile out.
 */
export function stripTiles({
  year,
  played,
  boards,
  viewerId,
  shown,
}: {
  year: number;
  played: readonly GradedWeek[];
  boards: { season: readonly LeaderboardRow[]; postseason: readonly LeaderboardRow[] | null };
  viewerId: number;
  shown: View;
}): StripTile[] {
  const going = weekInProgress(played);
  const boardTile = (board: Stretch, rows: readonly LeaderboardRow[]): StripTile => {
    const mine = rows.find((row) => row.member.id === viewerId);
    const title = board === "season" ? "Season" : "Postseason";
    return {
      key: board,
      season: true,
      href: `/leaderboard?week=${board === "season" ? SEASON_PARAM : POSTSEASON_PARAM}`,
      caption: String(year),
      title,
      place: mine ? ordinal(mine.rank) : null,
      won: false,
      live: false,
      current: shown === board,
      label: mine ? `${title} standings, you are ${ordinal(mine.rank)}` : `${title} standings`,
    };
  };
  const weeks = [...played].reverse().map((graded): StripTile => {
    const number = graded.week.weekNumber;
    const live = graded === going;
    const score = graded.scores.find((s) => s.member.id === viewerId);
    const won = graded.complete && (graded.weeklyWin?.winners.some((m) => m.id === viewerId) ?? false);
    const parts = [`Week ${number}`];
    if (live) parts.push("in progress");
    if (score?.played) parts.push(`${live ? "you have" : "you scored"} ${score.points}`);
    else if (score) parts.push("you made no picks");
    if (won) parts.push("Week winner");
    return {
      key: String(number),
      season: false,
      href: `/leaderboard?week=${number}`,
      caption: "Wk",
      title: String(number),
      place: null,
      won,
      live,
      current: typeof shown !== "string" && shown.week.weekNumber === number,
      label: parts.join(", "),
    };
  });
  const postseason = boards.postseason ? [boardTile("postseason", boards.postseason)] : [];
  return [...postseason, boardTile("season", boards.season), ...weeks];
}

/**
 * "2 games live · 1 to kick off": what is left of a Week in progress, for the
 * card that links back to the Live Board. Finals and voids are done, so they
 * are not counted; "game" is said once, on whichever half comes first.
 */
export function gamesLeftLabel(results: readonly GameResult[]): string {
  // A `due` Game is past its kickoff, so it is live here, not still to kick off.
  const live = results.filter(underway).length;
  const toKickOff = results.filter((r) => r.phase === "scheduled").length;
  const parts: string[] = [];
  if (live > 0) parts.push(`${plural(live, "game")} live`);
  if (toKickOff > 0) parts.push(parts.length ? `${toKickOff} to kick off` : `${plural(toKickOff, "game")} to kick off`);
  return parts.join(" · ");
}

/**
 * Where the Reveal card under a Week's standings goes (#244, board 9), or null
 * where there is no card: on either board, and on a Week still being played,
 * whose Reveal is the Live Board's to show.
 */
export function revealHref(shown: View): string | null {
  return typeof shown !== "string" && shown.complete ? `/leaderboard/reveal?week=${shown.week.weekNumber}` : null;
}
