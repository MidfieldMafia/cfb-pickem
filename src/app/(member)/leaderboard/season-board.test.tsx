// @vitest-environment jsdom
/**
 * The Season board's ways into History & Records (#620): the champion card's
 * own link while it shows, and a link card under the standings once it is
 * dismissed or when there is no champion. Plain DOM reads, as
 * `leaderboard-table.test.tsx` explains.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { SeasonBoard } from "./season-board";

afterEach(cleanup);

const DEE = { id: 1, displayName: "Dee", avatarId: null };
const CHAMPION = { members: [DEE], points: 128, corrected: false };

const historyLinks = () => screen.queryAllByRole("link", { name: /History & Records/ });

describe("SeasonBoard", () => {
  test("the champion card links to History & Records and no link card is drawn", () => {
    render(
      <SeasonBoard champion={CHAMPION} onDismiss={() => {}} history="/history">
        <p>standings</p>
      </SeasonBoard>,
    );
    const card = screen.getByRole("region", { name: "Dee is the Regular Season Champion" });
    const links = historyLinks();
    expect(links).toHaveLength(1);
    expect(card.contains(links[0])).toBe(true);
    expect(links[0].getAttribute("href")).toBe("/history");
  });

  test("the ✕ swaps the card for a link card under the standings", () => {
    const onDismiss = vi.fn(async () => {});
    render(
      <SeasonBoard champion={CHAMPION} onDismiss={onDismiss} history="/history">
        <p>standings</p>
      </SeasonBoard>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hide the champion card" }));
    expect(screen.queryByRole("region")).toBeNull();
    expect(onDismiss).toHaveBeenCalledOnce();
    const links = historyLinks();
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("/history");
    // Under the standings, not above them.
    const standings = screen.getByText("standings");
    expect(standings.compareDocumentPosition(links[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("with no champion card, the link card shows under the standings", () => {
    render(
      <SeasonBoard champion={null} onDismiss={() => {}} history="/history">
        <p>standings</p>
      </SeasonBoard>,
    );
    expect(screen.queryByRole("region")).toBeNull();
    expect(historyLinks()).toHaveLength(1);
  });
});
