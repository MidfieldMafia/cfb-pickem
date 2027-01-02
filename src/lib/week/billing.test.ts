import { describe, expect, it } from "vitest";
import logos from "@/lib/logos.json";
import bowls from "@/data/bowls.json";
import championships from "@/data/championships.json";
import { billingOf } from "./billing";

const kickoff = "2026-12-05T21:00:00.000Z";
const sec = { awayTeam: "Texas", homeTeam: "Georgia", kickoff };
const eggBowl = { awayTeam: "Mississippi State", homeTeam: "Ole Miss", kickoff };
/** Fri, Dec 18, 1:30 PM Eastern, at Raymond James Stadium. */
const gasparilla = { awayTeam: "Cincinnati", homeTeam: "Alabama", kickoff: "2026-12-18T18:30:00.000Z" };

describe("billingOf", () => {
  it("bills a championship game by its short title, with no trophy, in Championship Week", () => {
    expect(billingOf("championship", sec)).toEqual({ name: "SEC Championship", trophy: null });
  });

  it("matches a championship with home and away either way round", () => {
    expect(billingOf("championship", { awayTeam: "Georgia", homeTeam: "Texas", kickoff })).toEqual({
      name: "SEC Championship",
      trophy: null,
    });
  });

  it("gives the Big Ten game, the one with a trophy, no trophy line", () => {
    expect(billingOf("championship", { awayTeam: "Indiana", homeTeam: "UCLA", kickoff })).toEqual({
      name: "Big Ten Championship",
      trophy: null,
    });
  });

  it("bills a rivalry game by name and trophy in Rivalry Week", () => {
    expect(billingOf("rivalry", eggBowl)).toEqual({ name: "Egg Bowl", trophy: "Golden Egg" });
  });

  it("bills nothing for a championship pair in Rivalry Week, or a rivalry in Championship Week", () => {
    expect(billingOf("rivalry", sec)).toBeNull();
    expect(billingOf("championship", eggBowl)).toBeNull();
  });

  it("bills nothing for an ordinary game, or while the Look is off", () => {
    expect(billingOf("championship", { awayTeam: "Oklahoma", homeTeam: "Michigan", kickoff })).toBeNull();
    expect(billingOf(null, sec)).toBeNull();
    expect(billingOf(null, eggBowl)).toBeNull();
  });
});

describe("billingOf for a bowl game", () => {
  it("bills a bowl by its short name, with no Look and no trophy line", () => {
    expect(billingOf(null, gasparilla)).toEqual({ name: "Gasparilla Bowl", trophy: null });
  });

  it("matches with home and away either way round, and under any Look", () => {
    expect(billingOf(null, { ...gasparilla, awayTeam: "Alabama", homeTeam: "Cincinnati" })?.name).toBe("Gasparilla Bowl");
    expect(billingOf("championship", gasparilla)?.name).toBe("Gasparilla Bowl");
  });

  it("bills a campus playoff game as CFP First Round", () => {
    expect(billingOf(null, { awayTeam: "Iowa", homeTeam: "Tennessee", kickoff: "2026-12-19T17:00:00.000Z" })?.name).toBe("CFP First Round");
  });

  it("bills a Playoff quarterfinal or semifinal by the bowl that hosts it", () => {
    expect(billingOf(null, { awayTeam: "BYU", homeTeam: "Georgia", kickoff: "2027-01-01T21:00:00.000Z" })?.name).toBe("Peach Bowl");
    expect(billingOf(null, { awayTeam: "Notre Dame", homeTeam: "Utah", kickoff: "2027-01-16T00:30:00.000Z" })?.name).toBe("Sugar Bowl");
  });

  it("still bills a bowl postponed a day", () => {
    // The Rose Bowl, moved from Fri Jan 1 at 8:00 PM Eastern to Sat Jan 2 at 4:00 PM.
    const rose = { awayTeam: "Texas", homeTeam: "Wake Forest" };
    expect(billingOf(null, { ...rose, kickoff: "2027-01-02T01:00:00.000Z" })?.name).toBe("Rose Bowl");
    expect(billingOf(null, { ...rose, kickoff: "2027-01-02T21:00:00.000Z" })?.name).toBe("Rose Bowl");
  });

  it("still bills a late kickoff whose UTC date is the next day", () => {
    // Buffalo vs North Texas, Tue Dec 15 at 8:00 PM Eastern: 01:00 on the 16th in UTC.
    expect(billingOf(null, { awayTeam: "Buffalo", homeTeam: "North Texas", kickoff: "2026-12-16T01:00:00.000Z" })?.name).toBe(
      "Frisco Football Classic",
    );
  });

  it("bills nothing when the same two schools meet in another week", () => {
    expect(billingOf(null, { ...gasparilla, kickoff: "2027-09-11T16:00:00.000Z" })).toBeNull();
    expect(billingOf(null, { ...gasparilla, kickoff: "2026-12-12T18:30:00.000Z" })).toBeNull();
  });
});

describe("the bowl data file", () => {
  it("names every school as the slate does: a logos.json name, or the short name CFBD now uses", () => {
    const schools = new Set(logos.flatMap((logo) => [logo.school, ...("short" in logo && logo.short ? [logo.short] : [])]));
    const unknown = bowls.flatMap((b) => [b.home, b.away]).filter((school) => !schools.has(school));
    expect(unknown).toEqual([]);
  });

  it("dates every bowl as a calendar day and gives it a short title taken from the feed's", () => {
    for (const b of bowls) {
      expect(b.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // A Playoff game's feed title wraps its bowl: "… Quarterfinal at the Goodyear Cotton Bowl Classic".
      expect(b.officialTitle.includes(b.title) || b.title === "CFP First Round").toBe(true);
    }
  });
});

describe("the championship data file", () => {
  it("names every school as the slate does, by its logos.json name", () => {
    // North Dakota State plays its first FBS season in 2026 and has no logos.json
    // entry yet; CFBD spells it "North Dakota State" (#603).
    const schools = new Set([...logos.map((logo) => logo.school), "North Dakota State"]);
    const unknown = championships.flatMap((c) => [c.home, c.away]).filter((school) => !schools.has(school));
    expect(unknown).toEqual([]);
  });

  it("holds each pairing once", () => {
    const pairs = championships.map((c) => [c.home, c.away].sort().join(" | "));
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("carries no trophy, since Championship Week shows no trophy line", () => {
    expect(championships.filter((c) => "trophy" in c)).toEqual([]);
  });
});
