import { describe, expect, test } from "vitest";
import { bannerPinned } from "./banner";

const CHAMPION = { members: [{ id: 1, displayName: "Dee", avatarId: null }], points: 128, corrected: false };

describe("bannerPinned", () => {
  test("never shows before Week 13 settles, however many Weeks are published", () => {
    expect(bannerPinned(null, [11, 12, 13])).toBe(false);
  });

  test("shows once Week 13 has settled and nothing past it is published", () => {
    expect(bannerPinned(CHAMPION, [11, 12, 13])).toBe(true);
    expect(bannerPinned(CHAMPION, [])).toBe(true);
  });

  test("is gone once Championship Week's slate is published", () => {
    expect(bannerPinned(CHAMPION, [12, 13, 14])).toBe(false);
  });

  test("stays gone for any later Week too", () => {
    expect(bannerPinned(CHAMPION, [13, 15])).toBe(false);
  });
});
