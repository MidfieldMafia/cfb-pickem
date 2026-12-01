// @vitest-environment jsdom
/**
 * The pennant menu's History & Records row (#620): drawn for the group being
 * viewed, between Manage and the profile link, and left out for a member in
 * no group. Plain DOM reads, as `week-look.test.tsx` does.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { MemberMenu } from "./member-menu";

afterEach(cleanup);

const CASEY = { avatarId: null, displayName: "Casey" };

describe("MemberMenu", () => {
  test("has a History & Records row between Manage and the profile link", () => {
    render(<MemberMenu member={CASEY} manage="/console" history="/history" />);
    const rows = screen.getAllByRole("link", { hidden: true });
    const names = rows.map((row) => row.textContent);
    const at = names.indexOf("History & Records");
    expect(at).toBeGreaterThan(names.indexOf("Manage"));
    expect(at).toBeLessThan(names.indexOf("CaseyYour profile"));
    expect(rows[at].getAttribute("href")).toBe("/history");
  });

  test("has no History & Records row without a group", () => {
    render(<MemberMenu member={CASEY} />);
    expect(screen.queryByText("History & Records")).toBeNull();
  });
});
