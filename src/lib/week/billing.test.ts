import { describe, expect, it } from "vitest";
import logos from "@/lib/logos.json";
import championships from "@/data/championships.json";
import { billingOf } from "./billing";

const sec = { awayTeam: "Texas", homeTeam: "Georgia" };
const eggBowl = { awayTeam: "Mississippi State", homeTeam: "Ole Miss" };

describe("billingOf", () => {
  it("bills a championship game by its short title, with no trophy, in Championship Week", () => {
    expect(billingOf("championship", sec)).toEqual({ name: "SEC Championship", trophy: null });
  });

  it("matches a championship with home and away either way round", () => {
    expect(billingOf("championship", { awayTeam: "Georgia", homeTeam: "Texas" })).toEqual({
      name: "SEC Championship",
      trophy: null,
    });
  });

  it("gives the Big Ten game, the one with a trophy, no trophy line", () => {
    expect(billingOf("championship", { awayTeam: "Indiana", homeTeam: "UCLA" })).toEqual({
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
    expect(billingOf("championship", { awayTeam: "Oklahoma", homeTeam: "Michigan" })).toBeNull();
    expect(billingOf(null, sec)).toBeNull();
    expect(billingOf(null, eggBowl)).toBeNull();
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
