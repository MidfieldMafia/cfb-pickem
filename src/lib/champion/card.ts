/**
 * The Regular Season Champion card's ✕ (#616): whether the Season board shows
 * the card to a member, and the row the ✕ writes. One row per member, group
 * and season (`championCardDismissals`), permanent and on every device, in
 * the shape of `@/lib/tours/dismissals`. It hides only the card: the Trophy
 * in the champion's row and the celebration sheet (`./sheet`) keep their own rules.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { championCardDismissals, type Member } from "@/db/schema";
import type { Db } from "@/db/types";
import { memberGroups } from "@/lib/groups/memberships";
import { activeSeason } from "@/lib/slate/slate";

/**
 * A group the member is not in, or no group id at all. A fault, not a
 * `Refusal`: the card only ever sends the group it was rendered for, so this
 * is a forged or stale POST.
 */
export class InvalidChampionCard extends Error {}

/**
 * Whether `memberId` has hidden the card in `groupId` for `seasonId`. A read
 * that fails counts as dismissed: a fault shows no card rather than one the
 * member already hid.
 */
export async function championCardDismissed(db: Db, memberId: number, groupId: number, seasonId: number): Promise<boolean> {
  try {
    const [row] = await db
      .select({ memberId: championCardDismissals.memberId })
      .from(championCardDismissals)
      .where(
        and(
          eq(championCardDismissals.memberId, memberId),
          eq(championCardDismissals.groupId, groupId),
          eq(championCardDismissals.seasonId, seasonId),
        ),
      )
      .limit(1);
    return row !== undefined;
  } catch (error) {
    console.warn("Champion card dismissal read failed:", error instanceof Error ? error.message : error);
    return true;
  }
}

/** Records the ✕ for the active season. A second one is a no-op and keeps the first time. */
export async function dismissChampionCard(db: Db, memberId: number, groupId: number, now: Date): Promise<void> {
  const season = await activeSeason(db);
  await db
    .insert(championCardDismissals)
    .values({ memberId, groupId, seasonId: season.id, dismissedAt: now })
    .onConflictDoNothing();
}

export interface DismissCardRoute {
  db: Db;
  requireMember: () => Promise<Member>;
  /** The wall clock unless given. */
  now?: () => Date;
}

/**
 * The ✕ over an injected route, so the `"use server"` file stays a line. Who
 * dismissed it comes from the session; the group is checked against the
 * member's own, because anyone who can send the POST can send any value.
 */
export async function dismissedFromAction(route: DismissCardRoute, groupId: unknown): Promise<void> {
  const member = await route.requireMember();
  const theirs = typeof groupId === "number" && (await memberGroups(route.db, member.id)).some((g) => g.group.id === groupId);
  if (!theirs) throw new InvalidChampionCard(`Not a group of theirs: ${String(groupId)}.`);
  await dismissChampionCard(route.db, member.id, groupId, route.now?.() ?? new Date());
}
