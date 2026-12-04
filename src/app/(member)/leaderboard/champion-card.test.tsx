// @vitest-environment jsdom
/**
 * The Regular Season Champion card (#589), design B: the title, each
 * champion's Pennant and name, their points, and "Corrected" only when a
 * Result Override is what crowned them, and its ✕ (#616). Plain DOM reads, as
 * `leaderboard-table.test.tsx` explains.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ChampionCard } from "./champion-card";

afterEach(cleanup);

const DEE = { id: 1, displayName: "Dee", avatarId: null };
const SAM = { id: 2, displayName: "Sam", avatarId: null };

describe("ChampionCard", () => {
  test("names the champion with their points", () => {
    render(<ChampionCard onDismiss={() => {}} champion={{ title: "season", members: [DEE], points: 128, corrected: false }} />);
    const card = screen.getByRole("region", { name: "Dee is the Regular Season Champion" });
    expect(card.textContent).toContain("Regular Season Champion");
    expect(card.textContent).toContain("Dee");
    expect(card.textContent).toContain("128 points");
    expect(card.textContent).not.toContain("Corrected");
  });

  test("says Corrected when an override crowned them", () => {
    render(<ChampionCard onDismiss={() => {}} champion={{ title: "season", members: [DEE], points: 128, corrected: true }} />);
    expect(screen.getByRole("region").textContent).toContain("Corrected");
  });

  test("shows co-champions side by side", () => {
    render(<ChampionCard onDismiss={() => {}} champion={{ title: "season", members: [DEE, SAM], points: 128, corrected: false }} />);
    const card = screen.getByRole("region", { name: "Dee and Sam are the Regular Season Champions" });
    expect(card.textContent).toContain("Dee and Sam");
  });

  test("the ✕ hides the card at once and records it", () => {
    const onDismiss = vi.fn(async () => {});
    render(<ChampionCard onDismiss={onDismiss} champion={{ title: "season", members: [DEE, SAM], points: 128, corrected: false }} />);
    fireEvent.click(screen.getByRole("button", { name: "Hide the champion card" }));
    expect(screen.queryByRole("region")).toBeNull();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  test("stays hidden when the write fails", async () => {
    const onDismiss = vi.fn(() => Promise.reject(new Error("offline")));
    render(<ChampionCard onDismiss={onDismiss} champion={{ title: "season", members: [DEE], points: 128, corrected: false }} />);
    fireEvent.click(screen.getByRole("button", { name: "Hide the champion card" }));
    await Promise.resolve();
    expect(screen.queryByRole("region")).toBeNull();
  });

  test("names the Postseason Champion on the Postseason board", () => {
    render(<ChampionCard onDismiss={() => {}} champion={{ title: "postseason", members: [SAM], points: 64, corrected: true }} />);
    const card = screen.getByRole("region", { name: "Sam is the Postseason Champion" });
    expect(card.textContent).toContain("Postseason Champion");
    expect(card.textContent).toContain("64 points");
    expect(card.textContent).toContain("Corrected");
  });
});
