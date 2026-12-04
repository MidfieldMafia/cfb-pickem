import type { Champion } from "@/lib/results/json";
import { REGULAR_SEASON_FINAL_WEEK } from "@/lib/scoring";

/**
 * Which champion's banner is pinned above Chat, if any (#611, #640):
 *
 * - The Regular Season Champion's from Week 13 settling until Championship
 *   Week's slate is published, then gone for everyone for the rest of the
 *   season. The title's home after that is the Season board.
 * - The Postseason Champion's from Week 18 settling for the rest of the
 *   season: no Week follows to unpin it, and the next season's first Week
 *   starts a season with no champion yet.
 *
 * A member's dismissal of a card plays no part.
 *
 * The champions are `seasonResult`'s, each null until its last Week is
 * settled. `publishedWeekNumbers` is every published Week of the season,
 * whether or not its Deadline has passed: publishing is the moment, not the
 * first kickoff.
 */
export function pinnedChampion(
  { champion, postseasonChampion }: { champion: Champion | null; postseasonChampion: Champion | null },
  publishedWeekNumbers: readonly number[],
): Champion | null {
  if (postseasonChampion) return postseasonChampion;
  if (!champion) return null;
  return publishedWeekNumbers.some((n) => n > REGULAR_SEASON_FINAL_WEEK) ? null : champion;
}
