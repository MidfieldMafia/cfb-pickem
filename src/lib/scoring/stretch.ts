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

/**
 * The last Postseason Week: Week 18, the CFP National Championship's own
 * Week, on #608's calendar (Weeks 14 to 18). Like Week 13, nothing in the data
 * marks it, so the board that ends there reads it from here.
 */
export const POSTSEASON_FINAL_WEEK = 18;

/** Which board a Week counts on: `season` through Week 13, `postseason` after it. */
export type Stretch = "season" | "postseason";

export function stretchOf(weekNumber: number): Stretch {
  return weekNumber <= REGULAR_SEASON_FINAL_WEEK ? "season" : "postseason";
}
