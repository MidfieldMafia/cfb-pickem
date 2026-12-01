/**
 * The two stretches of a Season, each with its own Leaderboard (ADR 0002):
 * the regular season through Week 13, and the Postseason from Championship
 * Week on, which starts everyone from zero.
 */

/**
 * The last regular-season Week: Week 13, fixed for 2026 (#586). Nothing else
 * marks it. `MAX_WEEK_NUMBER` stays 15, and the feed is read for the regular
 * season only, so the app has no other way to know which Week ends it.
 */
export const REGULAR_SEASON_FINAL_WEEK = 13;

/** Which board a Week counts on: `season` through Week 13, `postseason` after it. */
export type Stretch = "season" | "postseason";

export function stretchOf(weekNumber: number): Stretch {
  return weekNumber <= REGULAR_SEASON_FINAL_WEEK ? "season" : "postseason";
}
