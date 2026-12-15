import seeds from "@/data/playoff-seeds.json";
import type { CfbdPollWeek, WeekQuery } from "./types";
import { FIRST_POSTSEASON_WEEK } from "./weeks";

const COMMITTEE = "Playoff Committee Rankings";
const POLL_PREFERENCE = ["AP Top 25", "Coaches Poll"];

/**
 * The number beside each team's name in a Week, by team id: its Playoff seed
 * once the postseason starts, else its rank from the polls.
 *
 * A seed is not always the committee's rank. The last places go to conference
 * champions, so a team outside the committee's top 12, or its top 25, can be
 * seeded 12th (Boise State in 2026). The feed carries no seeds, so they are kept by hand
 * in `src/data/playoff-seeds.json`: a new season adds its twelve when the
 * bracket is announced. Until then its teams show their ranks.
 */
export function teamRanks(pollWeeks: CfbdPollWeek[], { year, week }: WeekQuery): Map<number, number> {
  const ranks = rankLookup(pollWeeks, week);
  if (week < FIRST_POSTSEASON_WEEK) return ranks;
  for (const s of seeds) if (s.season === year) ranks.set(s.teamId, s.seed);
  return ranks;
}

/**
 * Ranks for a week come from the most recent poll published on or before it,
 * because the week's own poll is not out until the previous Saturday's games
 * are played. The Playoff committee's rankings win from the first week they
 * exist. They come out on Tuesdays, two days after the polls, so until a
 * week's own are out the last ones stand rather than that week's AP poll.
 * Before the committee's first, prefers the AP poll, then the Coaches poll.
 */
export function rankLookup(pollWeeks: CfbdPollWeek[], week: number): Map<number, number> {
  const eligible = pollWeeks.filter((w) => w.week <= week).sort((a, b) => b.week - a.week);
  for (const names of [[COMMITTEE], POLL_PREFERENCE]) {
    for (const pollWeek of eligible) {
      for (const name of names) {
        const poll = pollWeek.polls.find((p) => p.poll === name);
        if (poll) {
          return new Map(poll.ranks.flatMap((r) => (r.rank === null ? [] : [[r.teamId, r.rank] as const])));
        }
      }
    }
  }
  return new Map();
}
