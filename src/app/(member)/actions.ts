"use server";

import { cookies } from "next/headers";
import { db } from "@/db";
import { dismissedFromAction } from "@/lib/champion/card";
import { seenFromAction } from "@/lib/champion/sheet";
import { CURRENT_GROUP_COOKIE, currentGroupCookieOptions, groupChoice } from "@/lib/groups/current";
import { requireMember } from "@/lib/members/current";
import type { ChampionTitle } from "@/lib/results/json";
import { dismissFromAction } from "@/lib/tours/route";

/**
 * Remembers the group a member tapped, per device.
 *
 * The posted id is re-checked against their own memberships rather than
 * trusted. A Server Action is a POST endpoint against the page that defined it,
 * reachable by anyone who can send the request, so the fact that only their own
 * groups are ever rendered into the form is not the check — this is.
 *
 * A group that is not theirs is ignored rather than refused: the only way to
 * reach that branch honestly is a switcher rendered before a membership ended,
 * and a stale tap should land them on a board they can see, not on an error.
 * `currentGroupChoice` falls back on the next read either way.
 *
 * Nothing is revalidated by hand. Mutating a cookie inside a Server Action
 * makes Next re-render the current route in the same response, so the board
 * underneath swaps without a second round trip.
 */
export async function switchGroup(formData: FormData): Promise<void> {
  const member = await requireMember();
  const wanted = Number(formData.get("groupId"));
  const choice = await groupChoice(db(), member.id, undefined);
  if (!choice?.groups.some((group) => group.id === wanted)) return;
  const store = await cookies();
  store.set(CURRENT_GROUP_COOKIE, String(wanted), currentGroupCookieOptions());
}

/** The Tour runner's Done, Skip and Escape. `dismissFromAction` says what it checks. */
export async function dismissTourAction(tourId: string): Promise<void> {
  await dismissFromAction({ db: db(), requireMember }, tourId);
}

/** A champion sheet's Close, scrim, Escape and See the Leaderboard. `seenFromAction` says what it checks. */
export async function championSheetSeenAction(groupId: number, title: ChampionTitle): Promise<void> {
  await seenFromAction({ db: db(), requireMember }, groupId, title);
}

/** A board's champion card's ✕. `dismissedFromAction` says what it checks. */
export async function championCardDismissAction(groupId: number, title: ChampionTitle): Promise<void> {
  await dismissedFromAction({ db: db(), requireMember }, groupId, title);
}
