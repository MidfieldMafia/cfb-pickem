/**
 * What a Game is billed as above its matchup while the Week wears a Look: a
 * rivalry's name and trophy in Rivalry Week (#591), a conference
 * championship's short title in Championship Week (#615). The championships
 * are hand-kept in `src/data/championships.json`, seeded from #603's research,
 * keyed by the two schools' names as the slate spells them. None of them
 * carries a trophy line: only the Big Ten's has a trophy, and one line on one
 * game would make it the odd one out.
 *
 * Bowl games are billed too, by their short name ("Gasparilla Bowl", the
 * feed's "Union Home Mortgage Gasparilla Bowl" without its sponsor), and need
 * no Look: the postseason wears none. They are hand-kept in
 * `src/data/bowls.json`, seeded from CFBD's postseason `/games` (`notes`), and
 * matched on the pair and the date, so a regular-season meeting of the same
 * two schools is never billed as their bowl.
 */
import bowls from "@/data/bowls.json";
import championships from "@/data/championships.json";
import type { WeekLook } from "./look";
import { pairKey, rivalryOf, type Rivalry } from "./rivalry";

/** The title billed above a Game, and the trophy it is played for, or null for none. */
export type Billing = Rivalry;

const CHAMPIONSHIPS: ReadonlyMap<string, Billing> = new Map(
  championships.map((c) => [pairKey(c.home, c.away), { name: c.title, trophy: null }]),
);

/** How far a kickoff may sit from a bowl's listed date and still be that bowl: a time zone either way, or a game moved a day. */
const BOWL_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

/** Every bowl by pair. A pair can meet in more than one season's bowls, so each holds a list. */
const BOWLS: ReadonlyMap<string, { at: number; billing: Billing }[]> = bowls.reduce((byPair, b) => {
  const key = pairKey(b.home, b.away);
  const at = Date.parse(`${b.date}T12:00:00-05:00`);
  byPair.set(key, [...(byPair.get(key) ?? []), { at, billing: { name: b.title, trophy: null } }]);
  return byPair;
}, new Map<string, { at: number; billing: Billing }[]>());

/** The bowl `game` is, or null. `kickoff` is the Game's ISO 8601 kickoff, as `GameJson` carries it. */
function bowlOf(game: { awayTeam: string; homeTeam: string; kickoff: string }): Billing | null {
  const kickoff = Date.parse(game.kickoff);
  const found = BOWLS.get(pairKey(game.awayTeam, game.homeTeam))?.find((b) => Math.abs(b.at - kickoff) <= BOWL_WINDOW_MS);
  return found?.billing ?? null;
}

/**
 * What `game` is billed as, or null for an ordinary game: a championship or a
 * rivalry while its Look is on, else a bowl game whatever the Look.
 */
export function billingOf(look: WeekLook | null, game: { awayTeam: string; homeTeam: string; kickoff: string }): Billing | null {
  if (look === "championship") {
    const championship = CHAMPIONSHIPS.get(pairKey(game.awayTeam, game.homeTeam));
    if (championship) return championship;
  }
  return rivalryOf(look, game) ?? bowlOf(game);
}
