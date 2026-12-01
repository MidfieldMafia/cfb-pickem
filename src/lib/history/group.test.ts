import { describe, expect, it } from "vitest";
import { historyGroup, historyHref } from "./group";

const family = { id: 1, name: "Family" };
const office = { id: 7, name: "Office" };
const choice = { current: family, groups: [family, office] };

describe("historyGroup", () => {
  it("shows the group the member is looking at when none is asked for", () => {
    expect(historyGroup(choice, undefined)).toBe(family);
  });

  it("shows another of the member's groups when the request names it", () => {
    expect(historyGroup(choice, "7")).toBe(office);
  });

  it("refuses a group the member is not in", () => {
    expect(historyGroup(choice, "9")).toBeNull();
  });

  it("refuses a value that names no group", () => {
    for (const value of ["", "abc", "7.0", "-7", ["1", "7"]]) expect(historyGroup(choice, value)).toBeNull();
  });
});

describe("historyHref", () => {
  it("keeps the asked-for group on the next page, and adds none when none was asked for", () => {
    expect(historyHref("/history/past", 7)).toBe("/history/past?group=7");
    expect(historyHref("/history", null)).toBe("/history");
  });
});
