import { describe, expect, test } from "vitest";
import type { Game } from "@/db/schema";
import { beforeWeekKickoff, boardStillAlive, stillAlive, type AliveRow, type AliveScore } from "./still-alive";

/** A member on the board: `points` is the season so far, `active` false once they have left. */
function row(id: number, points: number, active = true): AliveRow {
  return { member: { id }, totalPoints: points, active };
}

/** The member's last-Week Weekly Score before any kickoff: nothing earned, `max` still to come. */
function score(id: number, max: number): AliveScore {
  return { member: { id }, points: 0, maxPoints: max };
}

describe("stillAlive", () => {
  test("marks every member whose points plus the last Week's max reach the leader", () => {
    const rows = [row(1, 300), row(2, 250), row(3, 180), row(4, 100), row(5, 90)];
    const week = [score(1, 110), score(2, 110), score(3, 110), score(4, 110), score(5, 110)];
    // 180 + 110 = 290 falls short of 300, so only the top two can still finish first.
    expect(stillAlive(rows, week)).toEqual({ alive: [1, 2], clinched: false });
  });

  test("a member tied with the leader on points is alive, and so is one who can only just draw level", () => {
    const rows = [row(1, 300), row(2, 300), row(3, 190), row(4, 100), row(5, 100), row(6, 100)];
    const week = rows.map((r) => score(r.member.id, 110));
    expect(stillAlive(rows, week)).toEqual({ alive: [1, 2, 3], clinched: false });
  });

  test("a sole survivor has clinched", () => {
    const rows = [row(1, 400), row(2, 250), row(3, 200)];
    const week = rows.map((r) => score(r.member.id, 110));
    expect(stillAlive(rows, week)).toEqual({ alive: [1], clinched: true });
  });

  test("a member's own max counts, not a slate-wide figure", () => {
    const rows = [row(1, 300), row(2, 250), row(3, 250), row(4, 100)];
    // Member 3 skipped games, so their ceiling is 40 and 250 + 40 falls short.
    const week = [score(1, 110), score(2, 110), score(3, 40), score(4, 110)];
    expect(stillAlive(rows, week)).toEqual({ alive: [1, 2], clinched: false });
  });

  test("a member with no last-Week score has nothing to come", () => {
    const rows = [row(1, 300), row(2, 295), row(3, 100), row(4, 100), row(5, 100)];
    expect(stillAlive(rows, [score(1, 110)])).toEqual({ alive: [1], clinched: true });
  });

  test("only the max still to come counts: points already in the season are not added twice", () => {
    const rows = [row(1, 300), row(2, 250), row(3, 100), row(4, 100)];
    const week = [
      { member: { id: 1 }, points: 0, maxPoints: 110 },
      { member: { id: 2 }, points: 10, maxPoints: 40 },
      { member: { id: 3 }, points: 0, maxPoints: 110 },
      { member: { id: 4 }, points: 0, maxPoints: 110 },
    ];
    // Member 2's 250 already includes their 10: 250 + (40 - 10) = 280, short of 300.
    expect(stillAlive(rows, week)).toEqual({ alive: [1], clinched: true });
  });

  test("hides the mark when more than half the group is alive", () => {
    const rows = [row(1, 300), row(2, 290), row(3, 280), row(4, 100)];
    const week = rows.map((r) => score(r.member.id, 110));
    expect(stillAlive(rows, week)).toBeNull();
  });

  test("exactly half alive still shows", () => {
    const rows = [row(1, 300), row(2, 290), row(3, 100), row(4, 100)];
    const week = rows.map((r) => score(r.member.id, 110));
    expect(stillAlive(rows, week)).toEqual({ alive: [1, 2], clinched: false });
  });

  test("a member who has left is never marked, never the leader to catch, and not counted in the group", () => {
    // 1 has left while leading: the title is the best of the rest.
    const rows = [row(1, 500, false), row(2, 300), row(3, 100), row(4, 100), row(5, 100)];
    const week = rows.map((r) => score(r.member.id, 110));
    expect(stillAlive(rows, week)).toEqual({ alive: [2], clinched: true });
    // Without 1 the group is four, and two of them alive is exactly half.
    const two = [row(1, 500, false), row(2, 300), row(3, 200), row(4, 100), row(5, 100)];
    expect(stillAlive(two, two.map((r) => score(r.member.id, 110)))).toEqual({ alive: [2, 3], clinched: false });
  });

  test("a group with nobody in it has no mark", () => {
    expect(stillAlive([], [])).toBeNull();
    expect(stillAlive([row(1, 10, false)], [score(1, 110)])).toBeNull();
  });
});

describe("beforeWeekKickoff", () => {
  const now = new Date("2027-01-25T15:00:00Z");
  const game = (kickoff: string, over: Partial<Game> = {}) =>
    ({
      kickoff: new Date(kickoff),
      void: false,
      status: "scheduled",
      homeScore: null,
      awayScore: null,
      overrideHomeScore: null,
      overrideAwayScore: null,
      liveFeed: null,
      ...over,
    }) as Game;
  const slate = (weekNumber: number, games: Game[]) => ({ week: { weekNumber }, games });

  test("is true on the board's last Week while every game is yet to kick off", () => {
    expect(beforeWeekKickoff(slate(18, [game("2027-01-26T00:30:00Z")]), 18, now)).toBe(true);
    expect(beforeWeekKickoff(slate(13, [game("2027-01-25T17:00:00Z"), game("2027-01-26T17:00:00Z")]), 13, now)).toBe(true);
  });

  test("is false once any game has kicked off", () => {
    expect(beforeWeekKickoff(slate(18, [game("2027-01-25T14:59:00Z"), game("2027-01-26T17:00:00Z")]), 18, now)).toBe(false);
  });

  test("is false in any Week but the one asked for, and with no published Slate", () => {
    expect(beforeWeekKickoff(slate(13, [game("2027-01-26T00:30:00Z")]), 18, now)).toBe(false);
    expect(beforeWeekKickoff(slate(17, [game("2027-01-26T00:30:00Z")]), 18, now)).toBe(false);
    expect(beforeWeekKickoff(null, 18, now)).toBe(false);
  });

  test("ignores a Void game, and is false when a game is under way ahead of its kickoff time", () => {
    expect(beforeWeekKickoff(slate(18, [game("2027-01-25T14:00:00Z", { void: true }), game("2027-01-26T00:30:00Z")]), 18, now)).toBe(true);
    const underWay = game("2027-01-26T00:30:00Z", { status: "in_progress", homeScore: 0, awayScore: 0 });
    expect(beforeWeekKickoff(slate(18, [underWay]), 18, now)).toBe(false);
  });

  test("is false for a Slate with no games", () => {
    expect(beforeWeekKickoff(slate(18, []), 18, now)).toBe(false);
  });
});

describe("boardStillAlive", () => {
  const now = new Date("2027-01-25T15:00:00Z");
  const scheduled = {
    kickoff: new Date("2027-01-26T00:30:00Z"),
    void: false,
    status: "scheduled",
    homeScore: null,
    awayScore: null,
    overrideHomeScore: null,
    overrideAwayScore: null,
    liveFeed: null,
  } as Game;
  const kickedOff = { ...scheduled, kickoff: new Date("2027-01-25T14:00:00Z") } as Game;
  // The Postseason board through Week 17, and the national championship's Week 18 before kickoff.
  const postseason = [row(1, 300), row(2, 250), row(3, 180), row(4, 100), row(5, 90)];
  const season = [row(1, 900), row(2, 880), row(3, 400), row(4, 300), row(5, 200)];
  const week18 = { week: { weekNumber: 18 }, scores: postseason.map((r) => score(r.member.id, 110)) };
  const week13 = { week: { weekNumber: 13 }, scores: season.map((r) => score(r.member.id, 110)) };
  const played = [week13, week18];

  test("marks the Postseason board before the national championship's Week kicks off", () => {
    const slate = { week: { weekNumber: 18 }, games: [scheduled] };
    expect(boardStillAlive("postseason", postseason, played, slate, now)).toEqual({ alive: [1, 2], clinched: false });
  });

  test("never marks the Season board, even on its own last Week before kickoff", () => {
    expect(boardStillAlive("season", season, played, { week: { weekNumber: 13 }, games: [scheduled] }, now)).toBeNull();
    expect(boardStillAlive("season", season, played, { week: { weekNumber: 18 }, games: [scheduled] }, now)).toBeNull();
  });

  test("no mark on a Week's own standings, once the last Week kicks off, or before it is played", () => {
    expect(boardStillAlive(null, postseason, played, { week: { weekNumber: 18 }, games: [scheduled] }, now)).toBeNull();
    expect(boardStillAlive("postseason", postseason, played, { week: { weekNumber: 18 }, games: [kickedOff] }, now)).toBeNull();
    expect(boardStillAlive("postseason", postseason, [week13], { week: { weekNumber: 18 }, games: [scheduled] }, now)).toBeNull();
  });

  test("no mark before an earlier Postseason Week's kickoff", () => {
    const week17 = { week: { weekNumber: 17 }, scores: week18.scores };
    expect(boardStillAlive("postseason", postseason, [week13, week17], { week: { weekNumber: 17 }, games: [scheduled] }, now)).toBeNull();
  });
});
