/**
 * Which poll a week's ranks come from. The recorded Week 2 feed carries the
 * real shape of the problem — the only poll week in it is week 1, and its
 * `polls` array lists the Coaches Poll before the AP — so it covers both the
 * look-back and the preference. The selection rules the recording cannot show
 * (a later poll week winning, null ranks, no poll at all) are built by hand.
 */
import { describe, expect, test } from "vitest";
import type { CfbdPollRank, CfbdPollWeek } from "./types";
import { rankLookup, teamRanks } from "./rankings";
import seeds from "@/data/playoff-seeds.json";
import rankings2026 from "./fixtures/2026-week-2/rankings.json";

const RECORDED = rankings2026 as CfbdPollWeek[];

const OHIO_STATE = 194;
const TEXAS = 251;
const LOUISVILLE = 97;

function pollWeek(week: number, polls: Record<string, [number, number | null][]>): CfbdPollWeek {
  return {
    season: 2026,
    seasonType: "regular",
    week,
    polls: Object.entries(polls).map(([poll, ranks]) => ({
      poll,
      ranks: ranks.map(([teamId, rank]): CfbdPollRank => ({ rank, teamId, school: `Team ${teamId}`, conference: null })),
    })),
  };
}

describe("ranks for a week, from the recorded feed", () => {
  test("week 2 reads the week 1 poll, because its own is not out until the previous Saturday is played", () => {
    expect(RECORDED.map((w) => w.week)).toEqual([1]);

    const week2 = rankLookup(RECORDED, 2);

    expect(week2.size).toBe(25);
    expect(week2.get(OHIO_STATE)).toBe(1);
    expect(week2.get(TEXAS)).toBe(5);
    // The same answer for the week the poll actually belongs to.
    expect(rankLookup(RECORDED, 1)).toEqual(week2);
  });

  test("prefers the AP poll over the Coaches poll even when the feed lists Coaches first", () => {
    expect(RECORDED[0].polls.map((p) => p.poll)).toEqual(["Coaches Poll", "AP Top 25"]);

    const ranks = rankLookup(RECORDED, 2);

    // The two polls disagree here: AP has Texas 5th and Notre Dame 4th, Coaches has them swapped.
    expect(ranks.get(TEXAS)).toBe(5);
    // Louisville is 24th in the AP poll and unranked by the coaches, so it is absent if the wrong poll wins.
    expect(ranks.get(LOUISVILLE)).toBe(24);
  });

  test("a week before the first poll of the season has no ranks at all", () => {
    expect(rankLookup(RECORDED, 0).size).toBe(0);
  });
});

describe("choosing among poll weeks", () => {
  const weeks = [
    pollWeek(1, { "AP Top 25": [[1, 1]] }),
    pollWeek(3, { "AP Top 25": [[1, 3]] }),
    pollWeek(2, { "AP Top 25": [[1, 2]] }),
  ];

  test("takes the most recent poll on or before the week, whatever order the feed arrives in", () => {
    expect(rankLookup(weeks, 3).get(1)).toBe(3);
    expect(rankLookup(weeks, 2).get(1)).toBe(2);
    expect(rankLookup(weeks, 1).get(1)).toBe(1);
  });

  test("looks back past a gap rather than giving up", () => {
    expect(rankLookup(weeks, 9).get(1)).toBe(3);
  });

  test("never reads a poll published after the week", () => {
    expect(rankLookup([pollWeek(5, { "AP Top 25": [[1, 1]] })], 4).size).toBe(0);
  });

  test("falls through to the Coaches poll for a week the AP poll skipped", () => {
    const coachesOnly = [pollWeek(2, { "Coaches Poll": [[7, 12]] })];

    expect(rankLookup(coachesOnly, 2).get(7)).toBe(12);
  });

  test("keeps looking back when the nearest week holds no poll it recognises", () => {
    // Week 2 carries only a poll outside the preference, so week 1's AP ranks stand
    // rather than the slate going unranked.
    const unrecognised = [pollWeek(1, { "AP Top 25": [[1, 1]] }), pollWeek(2, { "FCS Coaches Poll": [[1, 9]] })];

    expect(rankLookup(unrecognised, 2).get(1)).toBe(1);
  });

  test("drops a team the poll lists without a rank", () => {
    const withNulls = [pollWeek(2, { "AP Top 25": [[1, 1], [2, null], [3, 3]] })];

    const ranks = rankLookup(withNulls, 2);

    expect([...ranks]).toEqual([
      [1, 1],
      [3, 3],
    ]);
    expect(ranks.has(2)).toBe(false);
  });

  test("no poll weeks at all is an empty lookup, not a throw", () => {
    expect(rankLookup([], 2).size).toBe(0);
  });
});

describe("the Playoff committee's rankings", () => {
  const CFP = "Playoff Committee Rankings";
  const weeks = [
    pollWeek(9, { "AP Top 25": [[1, 4]] }),
    pollWeek(10, { "Coaches Poll": [[1, 6]], "AP Top 25": [[1, 5]], [CFP]: [[1, 7]] }),
    pollWeek(11, { "AP Top 25": [[1, 2]] }),
  ];

  test("win over the AP poll from the first week they exist, and not before", () => {
    expect(rankLookup(weeks, 10).get(1)).toBe(7);
    expect(rankLookup(weeks, 9).get(1)).toBe(4);
  });

  test("stand until the next ones are out, rather than giving way to a newer AP poll", () => {
    expect(rankLookup(weeks, 11).get(1)).toBe(7);
  });
});

describe("Playoff seeds", () => {
  const BOISE_STATE = 68;
  const BYU = 252;
  const USC = 30;
  // The committee's final 2026 rankings had USC 12th and Boise State, seeded 12th as a champion, unranked.
  const final = [pollWeek(15, { "AP Top 25": [[BYU, 10], [BOISE_STATE, 21]], "Playoff Committee Rankings": [[BYU, 8], [USC, 12]] })];

  test("a seeded team shows its seed, and the rest keep the committee's rank", () => {
    const ranks = teamRanks(final, { year: 2026, week: 15 });

    expect(ranks.get(BOISE_STATE)).toBe(12);
    expect(ranks.get(BYU)).toBe(8);
    expect(ranks.get(USC)).toBe(12);
  });

  test("apply only in the postseason, and only to their own season", () => {
    expect(teamRanks(final, { year: 2026, week: 14 }).has(BOISE_STATE)).toBe(false);
    expect(teamRanks(final, { year: 2027, week: 15 }).has(BOISE_STATE)).toBe(false);
  });

  test("each season seeds twelve different teams, 1 to 12", () => {
    for (const season of new Set(seeds.map((s) => s.season))) {
      const own = seeds.filter((s) => s.season === season);
      expect(own.map((s) => s.seed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect(new Set(own.map((s) => s.teamId)).size).toBe(12);
    }
  });
});
