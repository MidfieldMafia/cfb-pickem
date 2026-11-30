import { REGULAR_SEASON_FINAL_WEEK } from "@/lib/scoring";

/**
 * Whether the Regular Season Champion's banner is pinned above Chat (#611): from
 * Week 13 settling until Championship Week's slate is published, then gone for
 * everyone for the rest of the season. The title's home after that is the
 * Season board. A member's dismissal of the card there plays no part.
 *
 * `champion` is `seasonResult`'s, null until Week 13 is settled.
 * `publishedWeekNumbers` is every published Week of the season, whether or not
 * its Deadline has passed: publishing is the moment, not the first kickoff.
 */
export function bannerPinned(champion: object | null, publishedWeekNumbers: readonly number[]): boolean {
  if (!champion) return false;
  return !publishedWeekNumbers.some((n) => n > REGULAR_SEASON_FINAL_WEEK);
}
