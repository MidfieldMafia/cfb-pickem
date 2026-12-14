/**
 * How a matchup reads: "Cincinnati vs Alabama" at a neutral site, "Iowa at
 * Tennessee" on someone's campus. The away team is always named first, at a
 * neutral site too, because the spread, the scores and the box score are all
 * placed by the feed's home side; only the word between the names changes.
 *
 * Pure and client-safe.
 */
import type { GameDetail } from "@/lib/detail";

/**
 * Whether a game is at a neutral site, from its stored detail. `neutralSite` is
 * missing from snapshots taken before it was stored, and from games with no
 * snapshot at all; both read as a home game, as `fieldFor` reads them.
 */
export function isNeutralSite(detail: Pick<GameDetail, "neutralSite"> | null | undefined): boolean {
  return detail?.neutralSite === true;
}

/** The word between the two names. */
export function matchupWord(neutralSite: boolean): "vs" | "at" {
  return neutralSite ? "vs" : "at";
}

/** "Away vs Home" or "Away at Home". */
export function matchupLine(game: { awayTeam: string; homeTeam: string; neutralSite: boolean }): string {
  return `${game.awayTeam} ${matchupWord(game.neutralSite)} ${game.homeTeam}`;
}
