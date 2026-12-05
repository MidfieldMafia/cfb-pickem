import { describe, expect, test } from "vitest";
import { LIBERTY_AT_COASTAL_FINAL, LIBERTY_AT_COASTAL_Q2, noPlays } from "@/lib/cfbd/recorded";
import { newerScore, newestPlay, toLiveFeed, type LiveFeed } from "./live-feed";

/** Coastal Carolina at home to Liberty, by the feed's team ids. */
const TEAMS = { homeTeamId: 324, awayTeamId: 2335 };

describe("the row's slice of the live feed", () => {
  test("is the newest play and the header's next snap, from a real mid-game response", () => {
    expect(toLiveFeed(LIBERTY_AT_COASTAL_Q2, TEAMS)).toEqual({
      play: {
        id: "401869941249",
        text: "(10:31) No Huddle-Shotgun #4 K.Davis rush middle for 3 yards gain to the CCU31 (#92 A.Poole; #4 M.Pulliam)",
        type: "Rush",
        teamId: 2335,
        team: "Liberty",
        period: 2,
        clock: "10:27",
        wallClock: "2026-09-25T00:52:07.000Z",
        homeScore: 3,
        awayScore: 10,
      },
      // The header, not the play: the play's own down and spot are where it started.
      down: 2,
      distance: 7,
      yardsToGoal: 31,
      // Liberty ran it and kept it.
      ball: "away",
      // The play text's own spelling of each side, for the row's "at CCU 31".
      homeAbbr: "CCU",
      awayAbbr: "LIB",
    });
  });

  test("the ball after a kick is the receiving team's, not the header's possession", () => {
    // r01 00:20:52Z: Liberty had just kicked off, and the header still named Liberty. It was Coastal's ball at the LIB49.
    const drives = LIBERTY_AT_COASTAL_FINAL.drives;
    const kickoff = drives.findIndex((drive) => drive.plays[0]?.id === "401869941161");
    const r01 = { ...LIBERTY_AT_COASTAL_FINAL, possession: "Liberty", down: 1, distance: 10, yardsToGoal: 49 };
    const feed = toLiveFeed(
      { ...r01, drives: [...drives.slice(0, kickoff), { ...drives[kickoff], plays: [drives[kickoff].plays[0]] }] },
      TEAMS,
    );
    expect(feed).toMatchObject({ play: { id: "401869941161", team: "Liberty" }, yardsToGoal: 49, ball: "home" });
  });

  test("the ball is nobody's once the game is over", () => {
    expect(toLiveFeed(LIBERTY_AT_COASTAL_FINAL, TEAMS)).toMatchObject({ play: { type: "End of Game" }, ball: null });
  });

  test("the newest play is the last one logged, past a drive with none", () => {
    const [drive] = LIBERTY_AT_COASTAL_Q2.drives;
    expect(newestPlay([drive, { ...drive, plays: [] }])?.id).toBe("401869941249");
    expect(newestPlay([])).toBeNull();
  });

  test("a game the feed has logged nothing for has no slice", () => {
    expect(toLiveFeed(noPlays(401856682), TEAMS)).toBeNull();
  });

  test.each([
    ["after a timeout", 0],
    ["after a touchdown", -1],
    ["once final", null],
  ])("the header's down %s is no down-and-distance", (_, down) => {
    const feed = toLiveFeed({ ...LIBERTY_AT_COASTAL_Q2, down, distance: 0 }, TEAMS)!;
    expect(feed).toMatchObject({ down: null, distance: null, yardsToGoal: 31 });
  });
});

describe("a timeout keeps the down it found", () => {
  // The Q2 response, then the same with a timeout logged after its newest play and the header's down at 0.
  const before = toLiveFeed(LIBERTY_AT_COASTAL_Q2, TEAMS)!;
  const drives = LIBERTY_AT_COASTAL_Q2.drives;
  const last = drives.at(-1)!;
  const snap = last.plays.at(-1)!;
  const logged = (...plays: { id: string; playType: string; playText: string }[]) => ({
    ...LIBERTY_AT_COASTAL_Q2,
    down: 0,
    distance: 0,
    yardsToGoal: 0,
    drives: [...drives.slice(0, -1), { ...last, plays: [...last.plays, ...plays.map((p) => ({ ...snap, ...p }))] }],
  });
  const timeout = { id: "t1", playType: "Timeout", playText: "Timeout Coastal Carolina, clock 10:27" };

  test("the slice read before the timeout carries its down, distance and spot", () => {
    expect(toLiveFeed(logged(timeout), TEAMS, before)).toMatchObject({
      play: { id: "t1", type: "Timeout" },
      down: 2,
      distance: 7,
      yardsToGoal: 31,
    });
  });

  test("and keeps carrying it on the next pass, and through a second timeout", () => {
    const held = toLiveFeed(logged(timeout), TEAMS, before)!;
    const second = { id: "t2", playType: "Official Timeout", playText: "Official Timeout" };
    expect(toLiveFeed(logged(timeout), TEAMS, held)).toMatchObject({ down: 2, distance: 7, yardsToGoal: 31 });
    expect(toLiveFeed(logged(timeout, second), TEAMS, held)).toMatchObject({ down: 2, distance: 7 });
  });

  test("a snap logged since the slice was read is the header's to say", () => {
    const run = { id: "r1", playType: "Rush", playText: "(10:00) #4 K.Davis rush middle for 4 yards gain to the CCU27" };
    expect(toLiveFeed(logged(run, timeout), TEAMS, before)).toMatchObject({ down: null, distance: null });
  });

  test("with no down before the timeout, as after a field goal, there is none after it", () => {
    expect(toLiveFeed(logged(timeout), TEAMS, { ...before, down: null, distance: null })).toMatchObject({
      down: null,
      distance: null,
    });
  });

  test("with no slice before it, the header's 0 is no down", () => {
    expect(toLiveFeed(logged(timeout), TEAMS)).toMatchObject({ down: null, distance: null });
  });
});

describe("the running score to show", () => {
  const feed = (period: number, clock: string, awayScore: number, homeScore: number): LiveFeed => ({
    ...toLiveFeed(LIBERTY_AT_COASTAL_Q2, TEAMS)!,
    play: { ...toLiveFeed(LIBERTY_AT_COASTAL_Q2, TEAMS)!.play, period, clock, awayScore, homeScore },
  });
  const board = (period: number | null, clock: string | null) => ({ awayScore: 3, homeScore: 0, period, clock });

  test("is the feed's when its newest play is later in the game than the scoreboard", () => {
    // The scoreboard pads the clock and the feed does not; both are read as time left.
    expect(newerScore(board(1, "08:42"), feed(1, "6:10", 3, 7))).toEqual({ awayScore: 3, homeScore: 7 });
    expect(newerScore(board(1, "00:40"), feed(2, "14:55", 3, 7))).toEqual({ awayScore: 3, homeScore: 7 });
  });

  test("is the feed's at the same moment, since the scoreboard never led it", () => {
    expect(newerScore(board(1, "08:42"), feed(1, "8:42", 3, 7))).toEqual({ awayScore: 3, homeScore: 7 });
  });

  test("is the feed's when the scoreboard cannot say where it is", () => {
    expect(newerScore(board(null, null), feed(1, "8:42", 3, 7))).toEqual({ awayScore: 3, homeScore: 7 });
    expect(newerScore(board(1, null), feed(1, "8:42", 3, 7))).toEqual({ awayScore: 3, homeScore: 7 });
  });

  test("stays the scoreboard's when it is further on: a feed whose fetches have been failing", () => {
    expect(newerScore(board(1, "05:00"), feed(1, "8:42", 0, 0))).toEqual({ awayScore: 3, homeScore: 0 });
    expect(newerScore(board(2, "14:00"), feed(1, "0:12", 0, 0))).toEqual({ awayScore: 3, homeScore: 0 });
  });

  test("is the scoreboard's with no feed", () => {
    expect(newerScore(board(1, "08:42"), null)).toEqual({ awayScore: 3, homeScore: 0 });
  });
});
