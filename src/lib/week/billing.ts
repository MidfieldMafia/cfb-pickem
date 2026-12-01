/**
 * What a Game is billed as above its matchup while the Week wears a Look: a
 * rivalry's name and trophy in Rivalry Week (#591), a conference
 * championship's short title in Championship Week (#615). The championships
 * are hand-kept in `src/data/championships.json`, seeded from #603's research,
 * keyed by the two schools' names as the slate spells them. None of them
 * carries a trophy line: only the Big Ten's has a trophy, and one line on one
 * game would make it the odd one out.
 */
import championships from "@/data/championships.json";
import type { WeekLook } from "./look";
import { pairKey, rivalryOf, type Rivalry } from "./rivalry";

/** The title billed above a Game, and the trophy it is played for, or null for none. */
export type Billing = Rivalry;

const CHAMPIONSHIPS: ReadonlyMap<string, Billing> = new Map(
  championships.map((c) => [pairKey(c.home, c.away), { name: c.title, trophy: null }]),
);

/**
 * What `game` is billed as under `look`, or null: for a game the Look's file
 * does not hold, and for every game while the Look is off.
 */
export function billingOf(look: WeekLook | null, game: { awayTeam: string; homeTeam: string }): Billing | null {
  if (look === "championship") return CHAMPIONSHIPS.get(pairKey(game.awayTeam, game.homeTeam)) ?? null;
  return rivalryOf(look, game);
}
