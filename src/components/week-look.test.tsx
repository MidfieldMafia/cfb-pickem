// @vitest-environment jsdom
/**
 * The Week's Look band (#588, #614) shows only while the member layout hands
 * down the Look, and the launch screen learns the Look from what the member
 * screens last remembered. Plain DOM reads, as `live-board.test.tsx` explains.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { LOOK_KEY } from "@/lib/launch";
import { LaunchLookStrips, RivalryTitle, WeekLookBand, WeekLookProvider } from "./week-look";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("WeekLookBand", () => {
  test("reads RIVALRY WEEK between two hidden hairlines while the Look is on", () => {
    const { container } = render(
      <WeekLookProvider look="rivalry">
        <WeekLookBand />
      </WeekLookProvider>,
    );
    expect(container.textContent).toBe("Rivalry Week");
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBe(2);
    expect(localStorage.getItem(LOOK_KEY)).toBe("rivalry");
  });

  test("reads CHAMPIONSHIP WEEK, on the same strip, in Championship Week", () => {
    const { container } = render(
      <WeekLookProvider look="championship">
        <WeekLookBand />
      </WeekLookProvider>,
    );
    expect(container.textContent).toBe("Championship Week");
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBe(2);
    expect(container.firstElementChild?.className).toContain("bg-secondary");
    expect(localStorage.getItem(LOOK_KEY)).toBe("championship");
  });

  test("renders nothing, and forgets the Look, while it is off", () => {
    localStorage.setItem(LOOK_KEY, "rivalry");
    const { container } = render(
      <WeekLookProvider look={null}>
        <WeekLookBand />
      </WeekLookProvider>,
    );
    expect(container.innerHTML).toBe("");
    expect(localStorage.getItem(LOOK_KEY)).toBeNull();
  });

  test("renders nothing outside the member layout", () => {
    const { container } = render(<WeekLookBand />);
    expect(container.innerHTML).toBe("");
  });
});

describe("LaunchLookStrips", () => {
  test("renders one strip per Look, each marked with the Look it reads, for the CSS to pick from", () => {
    const { container } = render(<LaunchLookStrips className="w-full" />);
    const strips = [...container.querySelectorAll(".launch-look")];
    expect(strips.map((s) => [s.getAttribute("data-look"), s.textContent])).toEqual([
      ["rivalry", "Rivalry Week"],
      ["championship", "Championship Week"],
    ]);
    expect(strips.every((s) => s.className.includes("w-full"))).toBe(true);
  });
});

describe("RivalryTitle", () => {
  const eggBowl = { awayTeam: "Mississippi State", homeTeam: "Ole Miss" };
  const inLook = (look: "rivalry" | null, game: { awayTeam: string; homeTeam: string }, variant: "picks" | "sheet") =>
    render(
      <WeekLookProvider look={look}>
        <RivalryTitle game={game} variant={variant} />
      </WeekLookProvider>,
    ).container;

  test("bills a rivalry game by name and trophy on Picks, between the double rules", () => {
    const container = inLook("rivalry", eggBowl, "picks");
    expect(container.textContent).toBe("Egg BowlFor the Golden Egg");
    expect(container.firstElementChild?.className).toContain("border-double");
  });

  test("heads the game sheet with the name and trophy, and no rule", () => {
    const container = inLook("rivalry", eggBowl, "sheet");
    expect(container.textContent).toBe("Egg BowlFor the Golden Egg");
    expect(container.firstElementChild?.className).not.toContain("border");
  });

  test("shows the title alone for a rivalry with no trophy", () => {
    const container = inLook("rivalry", { awayTeam: "Auburn", homeTeam: "Alabama" }, "picks");
    expect(container.textContent).toBe("Iron Bowl");
  });

  test("renders nothing for an ordinary game, or while the Look is off", () => {
    expect(inLook("rivalry", { awayTeam: "Oklahoma", homeTeam: "Michigan" }, "picks").innerHTML).toBe("");
    cleanup();
    expect(inLook(null, eggBowl, "sheet").innerHTML).toBe("");
  });
});
