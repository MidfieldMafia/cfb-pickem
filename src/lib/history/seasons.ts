/**
 * History & Records (GLOSSARY.md, #618): a group's seasons as the page shows
 * them, the season being played in the featured box and every one before it
 * under Past champions. Pure, so the rules are tested without a database;
 * `./read` grades each season and hands it here.
 */
import { andJoin } from "@/lib/results/summary";
import { regularSeasonChampions, type ChampionCandidate } from "@/lib/scoring";
import type { SeasonResult } from "@/lib/scoring/types";

/** One season as one group played it, graded. `M` is how a screen names a member. */
export interface GroupSeason<M> {
  year: number;
  /** The group's grading: only the Weeks it played whose Deadline has passed. */
  graded: SeasonResult;
  /** Everyone the grading named, and whether they are still in the group. */
  candidates: readonly ChampionCandidate[];
  /** Each graded member's id to what the screen shows for them. */
  named: ReadonlyMap<string, M>;
  /** Each graded Game by the engine's id: its teams and pregame odds, for the Records that read them (#636). */
  games: ReadonlyMap<string, SlateGame>;
}

/** A Game's teams by name and its pregame win probability, which the engine's grading does not carry. */
export interface SlateGame {
  /** The home team's engine id, the `team` a Pick on it carries. */
  homeTeam: string;
  home: string;
  away: string;
  /** The home team's pregame win probability, 0 to 1, frozen at kickoff; null when the feed had none. */
  homeWp: number | null;
}

/** A half's champion, or co-champions, and their points on that half's board. */
export interface Champions<M> {
  members: M[];
  points: number;
}

/** One season's box: each half crowned, or null while it is TBD. */
export interface SeasonBox<M> {
  year: number;
  regular: Champions<M> | null;
  /** No seam crowns the Postseason Champion yet (#610, #622), so this is TBD for now. */
  postseason: Champions<M> | null;
}

export interface History<M> {
  /** The season being played; null only when there are no seasons at all. */
  featured: SeasonBox<M> | null;
  /** Every season before the featured one that the group played, newest first. */
  past: SeasonBox<M>[];
}

/**
 * A season has started for the group once it has played a Week, which is once
 * its first Week has passed its Deadline with a Pick in: until then the
 * season before keeps the box.
 */
function started<M>(season: GroupSeason<M>): boolean {
  return season.graded.weeks.length > 0;
}

/**
 * The Regular Season Champion through the champion seam, so the title keeps
 * its rules here too: settled Week 13, and only a member still in the group.
 */
function box<M>({ year, graded, candidates, named }: GroupSeason<M>): SeasonBox<M> {
  const crowned = regularSeasonChampions(graded, candidates);
  return {
    year,
    regular: crowned.length ? { members: crowned.map((row) => named.get(row.memberId)!), points: crowned[0].totalPoints } : null,
    postseason: null,
  };
}

/**
 * The featured box is the newest season the group has started, or, before it
 * has started any, the newest season there is, both halves TBD. Past
 * champions are the started seasons before it, newest first; a season the
 * group never played is no part of its history.
 */
export function history<M>(seasons: readonly GroupSeason<M>[]): History<M> {
  const newestFirst = [...seasons].sort((a, b) => b.year - a.year);
  const featured = newestFirst.find(started) ?? newestFirst[0];
  if (!featured) return { featured: null, past: [] };
  return {
    featured: box(featured),
    past: newestFirst.filter((s) => s.year < featured.year && started(s)).map(box),
  };
}

/** The Past champions button's line: "2027 and 2026", newest first as `past` is. */
export function pastYears(past: readonly Pick<SeasonBox<unknown>, "year">[]): string {
  return andJoin(past.map((s) => String(s.year)));
}
