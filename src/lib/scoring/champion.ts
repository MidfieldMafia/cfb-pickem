import { standings } from "./score-season";
import { POSTSEASON_FINAL_WEEK, REGULAR_SEASON_FINAL_WEEK, stretchOf, type Stretch } from "./stretch";
import type { LeaderboardRow, Member, SeasonResult } from "./types";

/** A member who could be crowned: anyone graded, and whether they are still in the group. */
export interface ChampionCandidate extends Member {
  /** False once the member has left: they keep their row on the board but cannot be champion. */
  active: boolean;
}

/**
 * The Regular Season Champion (GLOSSARY.md): the member first on the season's
 * Leaderboard once Week 13 is settled, ties broken by the season tiebreak
 * (`compareSeason`). Empty until then.
 *
 * - **Settled** is the graded Week's `complete`, every non-void Game final,
 *   which is `results/engine.weekSettled` over the same effective results.
 * - **The board** is the Season board, which stops at Week 13: Postseason
 *   points count only on their own board, so they never move the title.
 * - **Who** is the top member still in the group: a leader who has left is
 *   passed over, with no minimum number of Played Weeks.
 * - **Co-champions** are every such member level with that one on every
 *   tiebreak, which is the shared rank.
 *
 * Computed on read, never stored, so a Result Override moves it like the
 * board. Each row is the champion's line on that Week 13 board, for the
 * points a screen shows.
 */
export function regularSeasonChampions(season: SeasonResult, members: readonly ChampionCandidate[]): LeaderboardRow[] {
  return crowned(season, members, "season");
}

/**
 * The Postseason Champion (GLOSSARY.md): `regularSeasonChampions`' sibling
 * over the Postseason board, which counts only the Weeks after Week 13, from
 * zero. Empty until Week 18, the national championship's Week, is settled.
 * The same tiebreaks, co-champions and rule that only a member still in the
 * group can hold it.
 */
export function postseasonChampions(season: SeasonResult, members: readonly ChampionCandidate[]): LeaderboardRow[] {
  return crowned(season, members, "postseason");
}

/** The last Week of each board: the one whose settling crowns its champion. */
const FINAL_WEEK: Record<Stretch, number> = { season: REGULAR_SEASON_FINAL_WEEK, postseason: POSTSEASON_FINAL_WEEK };

function crowned(season: SeasonResult, members: readonly ChampionCandidate[], stretch: Stretch): LeaderboardRow[] {
  const finalWeek = FINAL_WEEK[stretch];
  const final = season.weeks.find((w) => w.weekNumber === finalWeek);
  if (!final?.complete) return [];
  const board = standings(
    season.weeks.filter((w) => stretchOf(w.weekNumber) === stretch && w.weekNumber <= finalWeek),
    [...members],
  );
  const stillIn = new Set(members.filter((m) => m.active).map((m) => m.id));
  const eligible = board.filter((row) => stillIn.has(row.memberId));
  if (eligible.length === 0) return [];
  return eligible.filter((row) => row.rank === eligible[0].rank);
}
