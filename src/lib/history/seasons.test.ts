import { describe, expect, it } from "vitest";
import { scoreSeason } from "@/lib/scoring";
import { finalGame, rules2026, week } from "@/lib/scoring/fixtures/build";
import type { Game, Member, Pick, Week } from "@/lib/scoring/types";
import { history, pastYears, type GroupSeason } from "./seasons";

const JOINED = "2026-08-01T00:00:00Z";
const members: Member[] = ["dee", "sam", "kim"].map((id) => ({ id, joinedAt: JOINED }));
const names = new Map([
  ["dee", "Dee"],
  ["sam", "Sam"],
  ["kim", "Kim"],
]);

/** One game a Week, home team winning: each member named in `right` picks it, the rest pick the loser. */
function oneGameWeek(weekNumber: number, right: string[], game?: Partial<Game>): Week {
  const id = `w${weekNumber}`;
  const picks: Pick[] = members.map((m) => ({ memberId: m.id, gameId: id, team: right.includes(m.id) ? "Home" : "Away" }));
  return week({
    weekNumber,
    deadline: `2026-11-${String(weekNumber).padStart(2, "0")}T16:00:00Z`,
    games: [{ ...finalGame(id, "Home", "Away", 21, 14), ...game }],
    picks,
  });
}

/** A season the group played these Weeks of, with `left` no longer in the group. */
function season(year: number, weeks: Week[], left: string[] = []): GroupSeason<string> {
  return {
    year,
    graded: scoreSeason(rules2026, weeks, members),
    candidates: members.map((m) => ({ ...m, active: !left.includes(m.id) })),
    named: names,
    games: new Map(),
  };
}

/** A season Dee won outright on 20 points. */
const deeWins2026Of = (year: number) => season(year, [oneGameWeek(12, ["dee", "sam"]), oneGameWeek(13, ["dee"])]);
const deeWins2026 = () => deeWins2026Of(2026);

describe("history", () => {
  it("features the one season, its Regular Season Champion crowned and its Postseason TBD, with nothing past", () => {
    expect(history([deeWins2026()])).toEqual({
      featured: { year: 2026, regular: { members: ["Dee"], points: 20 }, postseason: null },
      past: [],
    });
  });

  it("keeps the season before in the box while a new season has not passed its first Deadline", () => {
    const { featured, past } = history([deeWins2026(), season(2027, [])]);
    expect(featured?.year).toBe(2026);
    expect(past).toEqual([]);
  });

  it("gives the box to a new season once its first Week is played, both halves TBD, and moves the season before to the past", () => {
    expect(history([deeWins2026(), season(2027, [oneGameWeek(1, ["kim"])])])).toEqual({
      featured: { year: 2027, regular: null, postseason: null },
      past: [{ year: 2026, regular: { members: ["Dee"], points: 20 }, postseason: null }],
    });
  });

  it("lists every finished season newest first, whatever order they are read in", () => {
    const played = (year: number) => season(year, [oneGameWeek(1, ["kim"])]);
    const { featured, past } = history([deeWins2026(), played(2028), played(2027)]);
    expect(featured?.year).toBe(2028);
    expect(past.map((s) => s.year)).toEqual([2027, 2026]);
  });

  it("leaves out a season the group never played", () => {
    const { past } = history([season(2026, []), deeWins2026Of(2027), season(2028, [oneGameWeek(1, ["kim"])])]);
    expect(past.map((s) => s.year)).toEqual([2027]);
  });

  it("features the newest season, both halves TBD, before the group has played any", () => {
    expect(history([season(2026, [])])).toEqual({ featured: { year: 2026, regular: null, postseason: null }, past: [] });
  });

  it("has nothing to feature without a season", () => {
    expect(history([])).toEqual({ featured: null, past: [] });
  });

  it("puts co-champions in the one half, together", () => {
    const tied = season(2026, [oneGameWeek(12, ["dee", "sam"]), oneGameWeek(13, ["dee", "sam"])]);
    const regular = history([tied]).featured?.regular;
    expect(regular?.points).toBe(20);
    expect([...(regular?.members ?? [])].sort()).toEqual(["Dee", "Sam"]);
  });

  it("does not show a champion who has left the group, but the top member still in it", () => {
    const deeLeft = season(2026, [oneGameWeek(12, ["dee", "sam"]), oneGameWeek(13, ["dee"])], ["dee"]);
    expect(history([deeLeft]).featured?.regular).toEqual({ members: ["Sam"], points: 10 });
  });

  it("leaves the Regular Season TBD until Week 13 is settled", () => {
    const pending = season(2026, [oneGameWeek(12, ["dee"]), oneGameWeek(13, ["dee"], { status: "in_progress" })]);
    expect(history([pending]).featured?.regular).toBeNull();
  });
});

describe("pastYears", () => {
  it("names the finished seasons' years as the Past champions button reads them", () => {
    const box = (year: number) => ({ year, regular: null, postseason: null });
    expect(pastYears([box(2026)])).toBe("2026");
    expect(pastYears([box(2027), box(2026)])).toBe("2027 and 2026");
    expect(pastYears([box(2028), box(2027), box(2026)])).toBe("2028, 2027 and 2026");
  });
});
