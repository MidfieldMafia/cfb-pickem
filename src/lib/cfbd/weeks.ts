import { Refusal } from "@/lib/refusal";
import type { WeekQuery } from "./types";

/**
 * Which CollegeFootballData week an app Week reads (#621, decided in #608).
 *
 * Weeks 1 to 14 are CFBD's `regular` week of the same number; Week 14 is
 * Championship Week. CFBD files every FBS bowl and CFP game as `postseason`
 * week 1, Dec 12 to Jan 28, so Weeks 15 to 19 all ask for that one week and
 * each keeps only the games kicking off inside its own dates. Army–Navy is
 * `regular` week 15, which no app Week asks for, so it is never a candidate.
 */
export const FIRST_POSTSEASON_WEEK = 15;

/** A postseason Week of a season whose dates nobody has kept yet: the commissioner opened it too early. */
export class NoPostseasonDates extends Refusal {
  constructor(year: number) {
    super(`There are no postseason dates for ${year} yet.`);
  }
}

/** What one app Week asks CFBD for, and the kickoffs it keeps. */
export interface CfbdWeek {
  seasonType: "regular" | "postseason";
  week: number;
  /** Null for a regular week, which keeps every game CFBD lists for it. */
  window: { start: Date; end: Date } | null;
}

/**
 * Each postseason Week's first and last day, Eastern, both inclusive: Sat–Fri
 * like other Weeks, stretched so each CFP round sits in its own Week (#608),
 * with the bowls before the Quarterfinals in a Week of their own: 2026's Week
 * 16 Slate was published with games through Sat Dec 26 only.
 * Kept by hand, since nothing in CFBD's data says where one Week ends: a new
 * season adds its row here before its Week 15 Slate is built.
 *
 * 2025 is there so a database on the 2025 season can be checked against a
 * postseason CFBD has finished: the same split around that year's CFP dates
 * (First Round Dec 19–20, Quarterfinals Dec 31–Jan 1, Semifinals Jan 8–9,
 * National Championship Jan 19), ending where CFBD's calendar does.
 */
const POSTSEASON_DAYS: Record<number, Record<number, readonly [string, string]>> = {
  2025: {
    15: ["2025-12-13", "2025-12-20"],
    16: ["2025-12-21", "2025-12-27"],
    17: ["2025-12-28", "2026-01-03"],
    18: ["2026-01-04", "2026-01-10"],
    19: ["2026-01-11", "2026-01-20"],
  },
  2026: {
    15: ["2026-12-12", "2026-12-19"],
    16: ["2026-12-20", "2026-12-26"],
    17: ["2026-12-27", "2027-01-02"],
    18: ["2027-01-03", "2027-01-16"],
    19: ["2027-01-17", "2027-01-28"],
  },
};

/** Midnight Eastern on a December or January day, when Eastern is always UTC−5. */
const easternMidnight = (day: string) => new Date(`${day}T00:00:00-05:00`);

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function cfbdWeekOf({ year, week }: WeekQuery): CfbdWeek {
  if (week < FIRST_POSTSEASON_WEEK) return { seasonType: "regular", week, window: null };
  const days = POSTSEASON_DAYS[year]?.[week];
  if (!days) throw new NoPostseasonDates(year);
  const [first, last] = days;
  return {
    seasonType: "postseason",
    week: 1,
    window: { start: easternMidnight(first), end: new Date(easternMidnight(last).getTime() + ONE_DAY_MS) },
  };
}

/** Whether a kickoff falls inside the Week: always, for a regular week. */
export function inWeek({ window }: CfbdWeek, kickoff: string): boolean {
  if (!window) return true;
  const at = new Date(kickoff).getTime();
  return at >= window.start.getTime() && at < window.end.getTime();
}
