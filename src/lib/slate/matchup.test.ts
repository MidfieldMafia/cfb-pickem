import { describe, expect, test } from "vitest";

import { isNeutralSite, matchupLine, matchupWord } from "./matchup";

describe("matchup", () => {
  test("a neutral-site game reads vs, a home game at", () => {
    expect(matchupWord(true)).toBe("vs");
    expect(matchupWord(false)).toBe("at");
    expect(matchupLine({ awayTeam: "Cincinnati", homeTeam: "Alabama", neutralSite: true })).toBe("Cincinnati vs Alabama");
    expect(matchupLine({ awayTeam: "Iowa", homeTeam: "Tennessee", neutralSite: false })).toBe("Iowa at Tennessee");
  });

  test("a snapshot without the flag, or no snapshot, reads as a home game", () => {
    expect(isNeutralSite({ neutralSite: true })).toBe(true);
    expect(isNeutralSite({ neutralSite: false })).toBe(false);
    expect(isNeutralSite({})).toBe(false);
    expect(isNeutralSite(null)).toBe(false);
    expect(isNeutralSite(undefined)).toBe(false);
  });
});
