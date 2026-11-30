/**
 * The Week strip's rules from #243: which view opens, which tiles carry a
 * trophy or the live mark, what each tile says to a screen reader, and the
 * games-left line on the card back to the Live Board. And from #610, the
 * Postseason board beside Season: its tile, and when it is the default.
 */
import { describe, expect, test } from "vitest";
import { DUE, finalResult, liveResult, SCHEDULED, voidResult } from "@/test/game";
import type { GradedWeek } from "@/lib/results/results";
import type { LeaderboardRow, WeeklyScore } from "@/lib/results/json";
import {
  boardStatusLabel,
  boardWeeks,
  gamesLeftLabel,
  movedSince,
  POSTSEASON_PARAM,
  revealHref,
  SEASON_PARAM,
  selectedView,
  stripTiles,
  weekInProgress,
  type View,
} from "./week-view";

const ME = 1;

function member(id: number) {
  return { id, displayName: `Member ${id}`, avatarId: null };
}

function score(id: number, points: number, played = true): WeeklyScore {
  return {
    member: member(id),
    played,
    place: 1,
    points,
    maxPoints: points,
    correct: 0,
    incorrect: 0,
    pending: 0,
    lockGameId: null,
    lockDropped: false,
    tiebreakerGuess: null,
    tiebreakerError: null,
  };
}

function week(weekNumber: number, complete: boolean, scores: WeeklyScore[] = [], winner?: number): GradedWeek {
  return {
    week: { id: 100 + weekNumber, weekNumber } as GradedWeek["week"],
    complete,
    scores,
    weeklyWin: winner === undefined ? null : { winners: [member(winner)], points: 0, decidedBy: "points" } as GradedWeek["weeklyWin"],
  };
}

function row(id: number, rank: number): LeaderboardRow {
  return {
    member: member(id),
    active: true,
    rank,
    previousRank: null,
    totalPoints: 0,
    correct: 0,
    incorrect: 0,
    weeklyWins: 0,
    weeksPlayed: 1,
    averagePoints: 0,
    cumulativeTiebreakerError: 0,
    averageTiebreakerMiss: 0,
  };
}

/** The Week number on screen, or the board's name. */
const named = (view: View) => (typeof view === "string" ? view : view.week.weekNumber);

describe("the view the Leaderboard opens on", () => {
  const settled = [week(1, true), week(2, true)];
  const saturday = [week(1, true), week(2, true), week(3, false)];

  test("opens on the Week in progress while its games are going", () => {
    expect(named(selectedView(saturday, undefined, false))).toBe(3);
  });

  test("opens on Season once every Week is final", () => {
    expect(selectedView(settled, undefined, false)).toBe("season");
  });

  test("?week= still chooses any played Week", () => {
    expect(named(selectedView(saturday, "1", false))).toBe(1);
  });

  test("?week=season holds Season even while a Week is in progress", () => {
    expect(selectedView(saturday, SEASON_PARAM, false)).toBe("season");
  });

  test("a Week that has not been played falls back to the default", () => {
    expect(named(selectedView(saturday, "9", false))).toBe(3);
    expect(selectedView(settled, "9", false)).toBe("season");
  });

  test("only the latest Week can be in progress, so an old unfinished one does not take over", () => {
    expect(weekInProgress([week(1, false), week(2, true)])).toBeNull();
  });
});

describe("the view once the Postseason is published", () => {
  const through13 = [week(12, true), week(13, true)];

  test("before Week 14 is published, opens on Season, and ?week=postseason is not there to ask for", () => {
    expect(selectedView(through13, undefined, false)).toBe("season");
    expect(selectedView(through13, POSTSEASON_PARAM, false)).toBe("season");
  });

  test("from Week 14's publish, before its Deadline, opens on Postseason", () => {
    expect(selectedView(through13, undefined, true)).toBe("postseason");
  });

  test("while Week 14 is in progress, opens on it", () => {
    expect(named(selectedView([...through13, week(14, false)], undefined, true))).toBe(14);
  });

  test("once Week 14 is final, opens on Postseason again", () => {
    expect(selectedView([...through13, week(14, true)], undefined, true)).toBe("postseason");
  });

  test("?week=postseason and ?week=season each ask for their board, even with a Week in progress", () => {
    const saturday = [...through13, week(14, false)];
    expect(selectedView(saturday, POSTSEASON_PARAM, true)).toBe("postseason");
    expect(selectedView(saturday, SEASON_PARAM, true)).toBe("season");
  });
});

describe("each board's Weeks", () => {
  const played = [week(12, true), week(13, true), week(14, true), week(15, false)];

  test("Season is Weeks 1 to 13, Postseason every Week after", () => {
    expect(boardWeeks(played, "season").map((w) => w.week.weekNumber)).toEqual([12, 13]);
    expect(boardWeeks(played, "postseason").map((w) => w.week.weekNumber)).toEqual([14, 15]);
  });

  test("the header says how far each board has got", () => {
    expect(boardStatusLabel("season", boardWeeks(played, "season"))).toBe("through Week 13");
    expect(boardStatusLabel("postseason", boardWeeks(played, "postseason"))).toBe("Week 15 in progress");
    expect(boardStatusLabel("postseason", [week(14, true)])).toBe("through Week 14");
  });

  test("the Postseason board is before Championship Week until its first Week is played, and Season before Week 1", () => {
    expect(boardStatusLabel("postseason", [])).toBe("before Championship Week");
    expect(boardStatusLabel("season", [])).toBe("before Week 1");
  });

  test("arrows are measured from the Week before the board's latest, and there are none with one Week played", () => {
    expect(movedSince(boardWeeks(played, "season"))).toBe(12);
    expect(movedSince(boardWeeks(played, "postseason"))).toBe(14);
    expect(movedSince([week(14, true)])).toBeNull();
    expect(movedSince([])).toBeNull();
  });
});

describe("the tiles", () => {
  const played = [
    week(1, true, [score(ME, 30), score(2, 20)], ME),
    week(2, true, [score(ME, 0, false), score(2, 40)], 2),
    week(3, false, [score(ME, 20), score(2, 10)], ME),
  ];
  const tiles = stripTiles({
    year: 2026,
    played,
    boards: { season: [row(2, 1), row(ME, 3)], postseason: null },
    viewerId: ME,
    shown: played[2],
  });

  test("Season first, then the Weeks newest first", () => {
    expect(tiles.map((t) => t.title)).toEqual(["Season", "3", "2", "1"]);
    expect(tiles.map((t) => t.caption)).toEqual(["2026", "Wk", "Wk", "Wk"]);
  });

  test("Season shows the viewer's place; Weeks show no score", () => {
    expect(tiles.map((t) => t.place)).toEqual(["3rd", null, null, null]);
  });

  test("a trophy only on a finished Week the viewer won, the live mark only on the Week in progress", () => {
    expect(tiles.map((t) => t.won)).toEqual([false, false, false, true]);
    expect(tiles.map((t) => t.live)).toEqual([false, true, false, false]);
  });

  test("the selected tile is the Week on screen, and links name their view", () => {
    expect(tiles.map((t) => t.current)).toEqual([false, true, false, false]);
    expect(tiles.map((t) => t.href)).toEqual([
      "/leaderboard?week=season",
      "/leaderboard?week=3",
      "/leaderboard?week=2",
      "/leaderboard?week=1",
    ]);
  });

  test("each tile says what it holds", () => {
    expect(tiles.map((t) => t.label)).toEqual([
      "Season standings, you are 3rd",
      "Week 3, in progress, you have 20",
      "Week 2, you made no picks",
      "Week 1, you scored 30, Week winner",
    ]);
  });

  test("a viewer who was not on a Week's board gets its number alone", () => {
    const [, only] = stripTiles({
      year: 2026,
      played: [week(1, true, [score(2, 10)])],
      boards: { season: [], postseason: null },
      viewerId: ME,
      shown: "season",
    });
    expect(only.label).toBe("Week 1");
  });
});

describe("the tiles once the Postseason is published", () => {
  const played = [week(13, true, [score(ME, 30)]), week(14, false, [score(ME, 10)])];
  const tiles = (shown: View, postseason: LeaderboardRow[] | null = [row(2, 1), row(ME, 2)]) =>
    stripTiles({ year: 2026, played, boards: { season: [row(ME, 1), row(2, 2)], postseason }, viewerId: ME, shown });

  test("Postseason first, shaped like Season, then Season, then the Weeks newest first", () => {
    const strip = tiles("postseason");
    expect(strip.map((t) => t.title)).toEqual(["Postseason", "Season", "14", "13"]);
    expect(strip.map((t) => t.caption)).toEqual(["2026", "2026", "Wk", "Wk"]);
    expect(strip.map((t) => t.season)).toEqual([true, true, false, false]);
  });

  test("each board's tile shows the viewer's place on that board", () => {
    const [post, season] = tiles("postseason");
    expect([post.place, season.place]).toEqual(["2nd", "1st"]);
    expect([post.label, season.label]).toEqual(["Postseason standings, you are 2nd", "Season standings, you are 1st"]);
  });

  test("links to ?week=postseason, and is current only when the Postseason board is on screen", () => {
    expect(tiles("postseason")[0]).toMatchObject({ key: "postseason", href: "/leaderboard?week=postseason", current: true });
    expect(tiles("postseason")[1].current).toBe(false);
    expect(tiles("season").map((t) => t.current)).toEqual([false, true, false, false]);
    expect(tiles(played[1]).map((t) => t.current)).toEqual([false, false, true, false]);
  });

  test("there is no Postseason tile before Week 14 is published", () => {
    expect(tiles("season", null).map((t) => t.title)).toEqual(["Season", "14", "13"]);
  });
});

describe("the games left in a Week in progress", () => {
  const live = liveResult(3, 7);
  const toCome = SCHEDULED;
  const final = finalResult(3, 7);
  const voided = voidResult();

  test("counts live games and games to kick off, and nothing that is over", () => {
    expect(gamesLeftLabel([live, live, toCome, final, voided])).toBe("2 games live · 1 to kick off");
  });

  test("counts a Due game, past kickoff with no score yet, as live rather than to kick off", () => {
    expect(gamesLeftLabel([DUE, toCome])).toBe("1 game live · 1 to kick off");
  });

  test("says 'game' once, on whichever half comes first", () => {
    expect(gamesLeftLabel([live])).toBe("1 game live");
    expect(gamesLeftLabel([toCome, toCome])).toBe("2 games to kick off");
  });
});

describe("the Reveal card under a Week's standings", () => {
  test("a finished Week links to its own Reveal", () => {
    expect(revealHref(week(2, true))).toBe("/leaderboard/reveal?week=2");
  });

  test("either board and a Week in progress have no card", () => {
    expect(revealHref("season")).toBeNull();
    expect(revealHref("postseason")).toBeNull();
    expect(revealHref(week(3, false))).toBeNull();
  });
});
