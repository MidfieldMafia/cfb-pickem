/**
 * A champion's celebration sheet (#592): whether the `(member)` layout opens
 * it for a member, and the seen row its dismissal writes. One row per member,
 * group, season and title (`championSheetViews`, #640), so each title's shows
 * once on any device, in the shape of `@/lib/tours/dismissals`: the Regular
 * Season Champion's once Week 13 is settled, the Postseason Champion's once
 * Week 18 is.
 */
import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { championSheetViews, championTitles, weeks, type Member } from "@/db/schema";
import type { Db } from "@/db/types";
import { memberGroups } from "@/lib/groups/memberships";
import type { Champion, ChampionTitle, ScoredMember } from "@/lib/results/json";
import { seasonResult, type SeasonResult } from "@/lib/results/results";
import { POSTSEASON_FINAL_WEEK, REGULAR_SEASON_FINAL_WEEK } from "@/lib/scoring";
import { activeSeason, deadlinePassed } from "@/lib/slate/slate";
import { isChampionTitle } from "./card";

/** What the sheet shows: the title, from the same `seasonResult` pass the Leaderboard's card reads. */
export interface ChampionSheet {
  title: ChampionTitle;
  year: number;
  champions: ScoredMember[];
  points: number;
  /** Whether the member viewing is a champion: only theirs has Share your win. */
  viewerIsChampion: boolean;
}

/**
 * A group the member is not in, no group id at all, or no title the app
 * crowns. A fault, not a `Refusal`: the sheet only ever sends the group and
 * title it was rendered for, so this is a forged or stale POST.
 */
export class InvalidChampionSheet extends Error {}

/** The Week whose settling crowns each title. */
const FINAL_WEEK: Record<ChampionTitle, number> = { season: REGULAR_SEASON_FINAL_WEEK, postseason: POSTSEASON_FINAL_WEEK };

/** `title`'s champion in a graded season. */
function championOf(result: SeasonResult, title: ChampionTitle): Champion | null {
  return title === "season" ? result.champion : result.postseasonChampion;
}

/**
 * The sheet to open for `memberId` in `groupId`, or null when there is none to
 * show: no champion yet, or one the member has already seen. A member who saw
 * it as somebody else's and has since been crowned by a Result Override sees
 * it once more, as theirs; a champion who saw it and has since lost the title
 * never does. Each title is its own sheet: should both be unseen, the Regular
 * Season Champion's comes first and the Postseason Champion's on the next
 * screen after it is closed.
 *
 * Until a title's last Week's Deadline has passed there cannot be its
 * champion, so the season is graded only from then: every member screen asks.
 *
 * A read that fails counts as seen: a fault shows nothing rather than a sheet
 * the member already closed.
 */
export async function championSheet(db: Db, memberId: number, groupId: number, now: Date): Promise<ChampionSheet | null> {
  try {
    const season = await activeSeason(db);
    const finals = await db.query.weeks.findMany({
      where: and(eq(weeks.seasonId, season.id), inArray(weeks.weekNumber, Object.values(FINAL_WEEK))),
    });
    const due = championTitles.filter((title) =>
      finals.some((w) => w.weekNumber === FINAL_WEEK[title] && deadlinePassed(w, now)),
    );
    if (due.length === 0) return null;
    const seen = await db
      .select({ title: championSheetViews.title, asChampion: championSheetViews.asChampion })
      .from(championSheetViews)
      .where(
        and(
          eq(championSheetViews.memberId, memberId),
          eq(championSheetViews.groupId, groupId),
          eq(championSheetViews.seasonId, season.id),
        ),
      );
    const seenAs = (title: ChampionTitle) => seen.find((row) => row.title === title);
    const open = due.filter((title) => !seenAs(title)?.asChampion);
    if (open.length === 0) return null;
    const result = await seasonResult(db, groupId, now);
    for (const title of open) {
      const champion = championOf(result, title);
      if (!champion) continue;
      const viewerIsChampion = champion.members.some((m) => m.id === memberId);
      if (seenAs(title) && !viewerIsChampion) continue;
      return { title, year: season.year, champions: champion.members, points: champion.points, viewerIsChampion };
    }
    return null;
  } catch (error) {
    console.warn("Champion sheet read failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Records that `member` has seen `title`'s sheet in `groupId`, however they
 * dismissed it, and whether they were that champion as they did. The champion
 * is graded again here rather than taken from the caller. Before there is one
 * there is no sheet to have seen, so nothing is written. A second sighting
 * keeps the first time, and only ever turns `asChampion` on.
 */
export async function seeChampionSheet(
  db: Db,
  member: Pick<Member, "id">,
  groupId: number,
  title: ChampionTitle,
  now: Date,
): Promise<void> {
  const result = await seasonResult(db, groupId, now);
  const champion = championOf(result, title);
  if (!champion) return;
  const asChampion = champion.members.some((m) => m.id === member.id);
  await db
    .insert(championSheetViews)
    .values({ memberId: member.id, groupId, seasonId: result.season.id, title, asChampion, seenAt: now })
    .onConflictDoUpdate({
      target: [championSheetViews.memberId, championSheetViews.groupId, championSheetViews.seasonId, championSheetViews.title],
      set: { asChampion: sql`${championSheetViews.asChampion} or excluded.as_champion` },
    });
}

export interface SeenRoute {
  db: Db;
  requireMember: () => Promise<Member>;
  /** The wall clock unless given. */
  now?: () => Date;
}

/**
 * The sheet's dismissal over an injected route, so the `"use server"` file
 * stays a line. Who saw it comes from the session; the group is checked
 * against the member's own, and the title against the two there are, because
 * anyone who can send the POST can send any value.
 */
export async function seenFromAction(route: SeenRoute, groupId: unknown, title: unknown): Promise<void> {
  if (!isChampionTitle(title)) throw new InvalidChampionSheet(`Not a title: ${String(title)}.`);
  const member = await route.requireMember();
  const theirs = typeof groupId === "number" && (await memberGroups(route.db, member.id)).some((g) => g.group.id === groupId);
  if (!theirs) throw new InvalidChampionSheet(`Not a group of theirs: ${String(groupId)}.`);
  await seeChampionSheet(route.db, member, groupId, title, route.now?.() ?? new Date());
}
