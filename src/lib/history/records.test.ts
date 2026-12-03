import { describe, expect, it } from "vitest";
import { scoreSeason } from "@/lib/scoring";
import { finalGame, rules2026, week } from "@/lib/scoring/fixtures/build";
import type { Game, Lock, Member, Pick, TiebreakerGuess, Week } from "@/lib/scoring/types";
import type { GroupSeason } from "./seasons";
import { bestWeekLine, qualifies, records, type Mark } from "./records";

const JOINED = "2026-08-01T00:00:00Z";
const ids = ["dee", "sam", "kim"] as const;
type Id = (typeof ids)[number];
const members: Member[] = ids.map((id) => ({ id, joinedAt: JOINED }));
const names = new Map<string, string>([
  ["dee", "Dee"],
  ["sam", "Sam"],
  ["kim", "Kim"],
]);

/**
 * One Week of two games, both won by the home team, the second the Tiebreaker
 * Game (combined 35). Each member named in `right` picks both home teams; the
 * rest pick both away. `lock` locks a member onto the first game, and `guess`
 * is each member's Tiebreaker Guess.
 */
function aWeek(
  weekNumber: number,
  right: Id[],
  { lock = [], guess = {}, played = ids, game = {} }: { lock?: Id[]; guess?: Partial<Record<Id, number>>; played?: readonly Id[]; game?: Partial<Game> } = {},
): Week {
  const a = `w${weekNumber}a`;
  const b = `w${weekNumber}b`;
  const picks: Pick[] = played.flatMap((id) =>
    [a, b].map((gameId) => ({ memberId: id, gameId, team: right.includes(id) ? "Home" : "Away" })),
  );
  const locks: Lock[] = lock.map((memberId) => ({ memberId, gameId: a }));
  const tiebreakerGuesses: TiebreakerGuess[] = Object.entries(guess).map(([memberId, g]) => ({ memberId, guess: g! }));
  return week({
    weekNumber,
    deadline: `2026-09-${String(weekNumber).padStart(2, "0")}T16:00:00Z`,
    tiebreakerGameId: b,
    games: [{ ...finalGame(a, "Home", "Away", 21, 14), ...game }, finalGame(b, "Home", "Away", 21, 14)],
    picks,
    locks,
    tiebreakerGuesses,
  });
}

/** `homeWp` gives a Game the home team's pregame win probability; a Game left out has none. */
function season(year: number, weeks: Week[], left: Id[] = [], homeWp: Record<string, number | null> = {}): GroupSeason<string> {
  return {
    year,
    graded: scoreSeason(rules2026, weeks, members),
    candidates: members.map((m) => ({ ...m, active: !left.includes(m.id as Id) })),
    named: names,
    games: new Map(Object.entries(homeWp).map(([id, wp]) => [id, { homeTeam: "Home", home: "Homeville", away: "Awayton", homeWp: wp }])),
  };
}

/** Each record's name to its [Week, Season] marks, as a row would show them. */
function table(seasons: GroupSeason<string>[]) {
  return Object.fromEntries(records(seasons).map((r) => [r.name, [r.week, r.season]]));
}

const show = (mark: Mark<string> | null) =>
  mark && { value: mark.value, unit: mark.unit, holders: mark.holders.map((h) => (h.left ? `${h.member} (left)` : h.member)), when: mark.when };

describe("records", () => {
  it("names the seven records in order, Weekly Wins, Lock record and Win % with no Week version, Biggest call with no Season", () => {
    const rows = records([season(2026, [aWeek(1, ["dee"])])]);
    expect(rows.map((r) => [r.name, r.hasWeek, r.hasSeason])).toEqual([
      ["Weekly Score", true, true],
      ["Tiebreaker Guess", true, true],
      ["Weekly Wins", false, true],
      ["Lock record", false, true],
      ["Win %", false, true],
      ["Against the Group", true, true],
      ["Biggest call", true, false],
    ]);
    expect(rows.filter((r) => r.note !== null).map((r) => r.name)).toEqual(["Against the Group", "Biggest call"]);
  });

  it("holds the highest Weekly Score and the most points in one regular season", () => {
    const t = table([season(2026, [aWeek(1, ["dee"], { lock: ["dee"] }), aWeek(2, ["sam", "kim"]), aWeek(3, ["sam"])])]);
    expect(show(t["Weekly Score"][0])).toEqual({ value: "30", unit: "points", holders: ["Dee"], when: "Week 1, 2026" });
    expect(show(t["Weekly Score"][1])).toEqual({ value: "40", unit: "points", holders: ["Sam"], when: "Regular season, 2026" });
  });

  it("counts no Championship Week or Postseason score, in either column", () => {
    const t = table([season(2026, [aWeek(13, ["dee"]), aWeek(14, ["sam"], { lock: ["sam"] }), aWeek(15, ["sam"])])]);
    expect(show(t["Weekly Score"][0])?.holders).toEqual(["Dee"]);
    expect(show(t["Weekly Score"][1])).toEqual({ value: "20", unit: "points", holders: ["Dee"], when: "Regular season, 2026" });
  });

  it("counts no Week until it is settled", () => {
    const t = table([season(2026, [aWeek(1, ["dee"]), aWeek(2, ["sam"], { lock: ["sam"], game: { status: "in_progress" } })])]);
    expect(show(t["Weekly Score"][0])).toEqual({ value: "20", unit: "points", holders: ["Dee"], when: "Week 1, 2026" });
  });

  it("lists every holder of a tie once, and each Week it was set", () => {
    const t = table([
      season(2026, [aWeek(4, ["dee", "kim"]), aWeek(10, ["dee"])]),
      season(2027, [aWeek(2, ["sam"])]),
    ]);
    expect(show(t["Weekly Score"][0])).toEqual({
      value: "20",
      unit: "points",
      holders: ["Dee", "Kim", "Sam"],
      when: "Weeks 4 and 10, 2026 and Week 2, 2027",
    });
  });

  it("keeps the record of a member who left, marked as having left", () => {
    const t = table([season(2026, [aWeek(1, ["kim"]), aWeek(2, ["kim"])], ["kim"])]);
    expect(show(t["Weekly Score"][1])?.holders).toEqual(["Kim (left)"]);
  });

  it("shows a dash in every column before a Week is settled", () => {
    expect(records([season(2026, [])]).map((r) => [r.week, r.season])).toEqual(Array(7).fill([null, null]));
  });

  it("holds the smallest Tiebreaker Guess miss, a Week without a Guess never counting as one", () => {
    const t = table([season(2026, [aWeek(1, ["dee"], { guess: { dee: 37, kim: 30 } }), aWeek(2, ["dee"], { guess: { kim: 34 } })])]);
    expect(show(t["Tiebreaker Guess"][0])).toEqual({ value: "1", unit: "off", holders: ["Kim"], when: "Week 2, 2026" });
  });

  it("holds the lowest average Tiebreaker miss over a season among members who played 70% of its settled Weeks", () => {
    const weeks = Array.from({ length: 10 }, (_, i) =>
      aWeek(i + 1, ["dee"], {
        played: i < 6 ? ids : i < 7 ? (["dee", "sam"] as const) : (["dee"] as const),
        guess: { dee: 33, sam: 36, kim: 35 },
      }),
    );
    const t = table([season(2026, weeks)]);
    // Kim never missed but played 6 of 10; Sam missed by 1 in 7 of 10, Dee by 2 in all 10.
    expect(show(t["Tiebreaker Guess"][1])).toEqual({ value: "1", unit: "off a Week", holders: ["Sam"], when: "Regular season, 2026" });
  });

  it("needs 10 of 13 settled Weeks, rounded up, to qualify", () => {
    expect([qualifies(9, 13), qualifies(10, 13), qualifies(7, 10), qualifies(6, 10)]).toEqual([false, true, true, false]);
  });

  it("holds the most Weekly Wins in one regular season", () => {
    const t = table([season(2026, [aWeek(1, ["dee"]), aWeek(2, ["dee"]), aWeek(3, ["sam"])])]);
    expect(show(t["Weekly Wins"][1])).toEqual({ value: "2", unit: "wins", holders: ["Dee"], when: "Regular season, 2026" });
  });

  describe("over a season Kim played 6 of 10 Weeks of, Sam 7 and Dee all 10", () => {
    // Every member who plays a Week locks it; everyone is right every Week but Dee in Week 10.
    const weeks = Array.from({ length: 10 }, (_, i) => {
      const played: readonly Id[] = i < 6 ? ids : i < 7 ? ["dee", "sam"] : ["dee"];
      return aWeek(i + 1, i < 9 ? [...played] : [], { played, lock: [...played] });
    });
    const t = table([season(2026, weeks)]);

    it("holds the best Lock record among members who qualify, shown W–L", () => {
      // Kim's 6–0 is under the minimum; Sam's 7–0 beats Dee's 9–1.
      expect(show(t["Lock record"][1])).toEqual({ value: "7–0", unit: "", holders: ["Sam"], when: "Regular season, 2026" });
    });

    it("holds the best win % among members who qualify, with its record", () => {
      expect(show(t["Win %"][1])).toEqual({ value: "100.0", unit: "%", holders: ["Sam"], when: "Regular season, 2026 · 14–0" });
    });
  });

  it("breaks a tie on Lock win % by more correct Locks, and shares a win % tie", () => {
    const t = table([
      season(2026, [
        aWeek(1, ["dee", "sam"], { lock: ["dee", "sam"] }),
        aWeek(2, ["dee", "sam"], { lock: ["dee", "sam"] }),
        aWeek(3, ["dee", "sam"], { lock: ["dee"] }),
      ]),
    ]);
    expect(show(t["Lock record"][1])).toEqual({ value: "3–0", unit: "", holders: ["Dee"], when: "Regular season, 2026" });
    expect(show(t["Win %"][1])).toEqual({ value: "100.0", unit: "%", holders: ["Dee", "Sam"], when: "Regular season, 2026 · 6–0" });
  });

  it("counts no Lock dropped by a Void", () => {
    const t = table([season(2026, [aWeek(1, ["dee"], { lock: ["dee", "sam"], game: { void: true } })])]);
    expect(t["Lock record"][1]).toBeNull();
  });

  describe("Against the Group", () => {
    it("counts correct Picks fewer than half the group took, the best Week and the season's total", () => {
      // Dee alone is right in Weeks 1 and 3 (1 of 3 on each Game); in Week 2 Dee and Sam are, 2 of 3.
      const t = table([season(2026, [aWeek(1, ["dee"]), aWeek(2, ["dee", "sam"]), aWeek(3, ["dee"])])]);
      expect(show(t["Against the Group"][0])).toEqual({ value: "2", unit: "wins", holders: ["Dee"], when: "Weeks 1 and 3, 2026" });
      expect(show(t["Against the Group"][1])).toEqual({ value: "4", unit: "wins", holders: ["Dee"], when: "Regular season, 2026" });
    });

    it("never counts a 50/50 split", () => {
      const t = table([season(2026, [aWeek(1, ["dee"], { played: ["dee", "sam"] })])]);
      expect([t["Against the Group"][0], t["Against the Group"][1]]).toEqual([null, null]);
    });

    it("counts nothing on a Void Game", () => {
      const t = table([season(2026, [aWeek(1, ["dee"], { game: { void: true } })])]);
      expect(show(t["Against the Group"][0])).toEqual({ value: "1", unit: "win", holders: ["Dee"], when: "Week 1, 2026" });
    });
  });

  describe("Biggest call", () => {
    it("holds the correct Pick with the lowest pregame chance, everyone who made it together", () => {
      const t = table([
        season(2026, [aWeek(1, ["dee"]), aWeek(2, ["sam", "kim"])], [], { w1a: 0.3, w1b: null, w2a: 0.2, w2b: 0.9 }),
      ]);
      expect(show(t["Biggest call"][0])).toEqual({
        value: "20",
        unit: "% to win",
        holders: ["Sam", "Kim"],
        when: "Week 2, 2026 · Homeville over Awayton",
      });
      expect(t["Biggest call"][1]).toBeNull();
    });

    it("reads an away team's chance as the rest of the home team's", () => {
      // The away team wins the first Game, which everyone picked; the home team was 75% to win it.
      const t = table([season(2026, [aWeek(1, [], { game: { homeScore: 10 } })], [], { w1a: 0.75, w1b: 0.5 })]);
      expect(show(t["Biggest call"][0])).toEqual({
        value: "25",
        unit: "% to win",
        holders: ["Dee", "Sam", "Kim"],
        when: "Week 1, 2026 · Awayton over Homeville",
      });
    });

    it("skips a Game without a win probability", () => {
      const t = table([season(2026, [aWeek(1, ["dee"])], [], { w1a: null })]);
      expect(t["Biggest call"][0]).toBeNull();
    });
  });

  it("names the best Week for the History page's Records button", () => {
    const named = (s: GroupSeason<string>) => ({ ...s, named: new Map([...s.named].map(([id, displayName]) => [id, { displayName }])) });
    expect(bestWeekLine(records([named(season(2026, [aWeek(1, ["dee", "kim"])]))]))).toBe("Best Week: Dee and Kim, 20 points");
    expect(bestWeekLine(records([named(season(2026, []))]))).toBeNull();
  });
});
