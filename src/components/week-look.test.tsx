// @vitest-environment jsdom
/**
 * The Week's Look band (#588, #614) shows only while the member layout hands
 * down the Look, and the launch screen learns the Look from what the member
 * screens last remembered. Plain DOM reads, as `live-board.test.tsx` explains.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { LOOK_KEY } from "@/lib/launch";
import type { WeekLook } from "@/lib/week/look";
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
  const inLook = (look: WeekLook | null, game: { awayTeam: string; homeTeam: string; kickoff?: string }, variant: "picks" | "sheet") =>
    render(
      <WeekLookProvider look={look}>
        <RivalryTitle game={{ kickoff: "2026-11-28T17:00:00.000Z", ...game }} variant={variant} />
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

  const sec = { awayTeam: "Texas", homeTeam: "Georgia" };

  test("bills a championship game by its short title on Picks, between the double rules, in Championship Week", () => {
    const container = inLook("championship", sec, "picks");
    expect(container.textContent).toBe("SEC Championship");
    expect(container.firstElementChild?.className).toContain("border-double");
  });

  test("heads the game sheet with the championship's title alone", () => {
    const container = inLook("championship", sec, "sheet");
    expect(container.textContent).toBe("SEC Championship");
    expect(container.firstElementChild?.className).not.toContain("border");
  });

  test("shows nothing for a championship pair under the Rivalry Week Look, or with no Look", () => {
    expect(inLook("rivalry", sec, "picks").innerHTML).toBe("");
    cleanup();
    expect(inLook(null, sec, "sheet").innerHTML).toBe("");
  });

  test("shows no championship game a trophy line, while a rivalry with a trophy still has one", () => {
    const bigTen = inLook("championship", { awayTeam: "Indiana", homeTeam: "UCLA" }, "sheet");
    expect(bigTen.textContent).toBe("Big Ten Championship");
    expect(bigTen.querySelector("svg")).toBeNull();
    cleanup();
    expect(inLook("rivalry", eggBowl, "sheet").textContent).toContain("For the Golden Egg");
  });

  test("bills a bowl game by its short name with no Look, on Picks and the game sheet", () => {
    const gasparilla = { awayTeam: "Cincinnati", homeTeam: "Alabama", kickoff: "2026-12-18T18:30:00.000Z" };
    const picks = inLook(null, gasparilla, "picks");
    expect(picks.textContent).toBe("Gasparilla Bowl");
    expect(picks.firstElementChild?.className).toContain("border-double");
    expect(picks.querySelector("svg")).toBeNull();
    cleanup();
    expect(inLook(null, gasparilla, "sheet").textContent).toBe("Gasparilla Bowl");
  });

  test("balances a long title that wraps on a phone", () => {
    const container = inLook("championship", { awayTeam: "Jacksonville State", homeTeam: "Liberty" }, "picks");
    expect(container.textContent).toBe("Conference USA Championship");
    expect(container.querySelector("span")?.className).toContain("text-balance");
  });
});
