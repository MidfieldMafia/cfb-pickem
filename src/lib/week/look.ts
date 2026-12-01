/**
 * The Look a Week wears: a presentation every member screen puts on together
 * for one Week of the season, and takes off with it, so no deploy is needed to
 * switch it off. Rivalry Week is the first (#588), Championship Week the
 * second (#614).
 */
import type { Game, Season, Week } from "@/db/schema";
import { weekSettled } from "@/lib/results/engine";

/** Every Look a Week can wear, for whatever must be ready for each before it knows which (the launch screen). */
export const WEEK_LOOKS = ["rivalry", "championship"] as const;

export type WeekLook = (typeof WEEK_LOOKS)[number];

type LookWeeks = readonly { year: number; weekNumber: number }[];

/** The Weeks that wear the Rivalry Week Look, by season year and week number. */
const RIVALRY_WEEKS: LookWeeks = [{ year: 2026, weekNumber: 13 }];

/** The Weeks that wear the Championship Week Look, by season year and week number. */
const CHAMPIONSHIP_WEEKS: LookWeeks = [{ year: 2026, weekNumber: 14 }];

const WEEKS_BY_LOOK: Record<WeekLook, LookWeeks> = { rivalry: RIVALRY_WEEKS, championship: CHAMPIONSHIP_WEEKS };

/** What `weekLook` reads of a Slate: the shape `publishedSlate` answers with. */
export interface LookSlate {
  season: Pick<Season, "year">;
  week: Pick<Week, "weekNumber" | "published">;
  games: readonly Game[];
}

/**
 * The Look for the published Week at `now`, or null for the default look. A
 * Week wears its Look from the moment its Slate is published until the Week is
 * settled, by `weekSettled`, the same rule the Week's own state reads: after
 * Rivalry Week the Regular Season Champion presentation takes over.
 */
export function weekLook(slate: LookSlate | null, now: Date): WeekLook | null {
  if (!slate || !slate.week.published) return null;
  const { year } = slate.season;
  const { weekNumber } = slate.week;
  const look = WEEK_LOOKS.find((l) => WEEKS_BY_LOOK[l].some((w) => w.year === year && w.weekNumber === weekNumber));
  if (!look) return null;
  return weekSettled(slate.games, now) ? null : look;
}
