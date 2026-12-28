import { describe, expect, test } from "vitest";
import { pinnedChampion } from "./banner";

const DEE = { id: 1, displayName: "Dee", avatarId: null };
const SAM = { id: 2, displayName: "Sam", avatarId: null };
const REGULAR = { title: "season" as const, members: [DEE], points: 128, corrected: false };
const POSTSEASON = { title: "postseason" as const, members: [SAM], points: 64, corrected: false };

const pinned = (champion: typeof REGULAR | null, postseasonChampion: typeof POSTSEASON | null, published: number[]) =>
  pinnedChampion({ champion, postseasonChampion }, published)?.title ?? null;

describe("the Regular Season Champion's banner", () => {
  test("never shows before Week 13 settles, however many Weeks are published", () => {
    expect(pinned(null, null, [11, 12, 13])).toBeNull();
  });

  test("shows once Week 13 has settled and nothing past it is published", () => {
    expect(pinned(REGULAR, null, [11, 12, 13])).toBe("season");
    expect(pinned(REGULAR, null, [])).toBe("season");
  });

  test("is gone once Championship Week's slate is published", () => {
    expect(pinned(REGULAR, null, [12, 13, 14])).toBeNull();
  });

  test("stays gone for any later Week too", () => {
    expect(pinned(REGULAR, null, [13, 15])).toBeNull();
  });
});

describe("the Postseason Champion's banner", () => {
  test("shows once Week 19 has settled, and stays through the offseason", () => {
    expect(pinned(REGULAR, POSTSEASON, [13, 14, 15, 16, 17, 18, 19])).toBe("postseason");
  });

  test("is the one shown even in a season with nothing published past Week 13", () => {
    expect(pinned(REGULAR, POSTSEASON, [13, 19])).toBe("postseason");
  });
});
