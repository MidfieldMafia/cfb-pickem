/**
 * The Regular Season Champion card's ✕ (#616): the read the Season board asks
 * and the row the ✕ writes, once per member, group and season, for good.
 */
import { describe, expect, test, vi } from "vitest";
import { championCardDismissals } from "@/db/schema";
import type { Db } from "@/db/types";
import { deleteGroup } from "@/lib/groups/console";
import { removeMember, setMemberActive } from "@/lib/members/members";
import { activeSeason } from "@/lib/slate/slate";
import { addGroup, familyGroup, joinGroup, seedWeek2, SUNDAY, THURSDAY, TUESDAY } from "@/test/week-2";
import { championCardDismissed, dismissChampionCard, dismissedFromAction, InvalidChampionCard } from "./card";

async function seeded() {
  const fixture = await seedWeek2();
  const family = await familyGroup(fixture.db);
  const season = await activeSeason(fixture.db);
  return { ...fixture, family, season };
}

describe("the card", () => {
  test("shows until the member dismisses it, then never again", async () => {
    const { db, grandma, family, season } = await seeded();
    expect(await championCardDismissed(db, grandma.id, family.id, season.id, "season")).toBe(false);

    await dismissChampionCard(db, grandma.id, family.id, "season", THURSDAY);

    expect(await championCardDismissed(db, grandma.id, family.id, season.id, "season")).toBe(true);
  });

  test("is one member's: another member still sees it", async () => {
    const { db, jonah, grandma, family, season } = await seeded();
    await dismissChampionCard(db, grandma.id, family.id, "season", THURSDAY);
    expect(await championCardDismissed(db, jonah.id, family.id, season.id, "season")).toBe(false);
  });

  test("is one group's and one season's", async () => {
    const { db, jonah, family, season } = await seeded();
    const friends = await addGroup(db, "Friends");
    await joinGroup(db, friends, jonah, TUESDAY);
    await dismissChampionCard(db, jonah.id, family.id, "season", THURSDAY);
    expect(await championCardDismissed(db, jonah.id, friends.id, season.id, "season")).toBe(false);
    expect(await championCardDismissed(db, jonah.id, family.id, season.id + 1, "season")).toBe(false);
  });

  test("counts a failed read as dismissed, so a fault shows no card the member hid", async () => {
    const broken = {
      select: () => {
        throw new Error("Neon is down");
      },
    } as unknown as Db;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await championCardDismissed(broken, 1, 1, 1, "season")).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

describe("each title's card", () => {
  test("hiding the Regular Season Champion's leaves the Postseason Champion's, and the other way round", async () => {
    const { db, jonah, grandma, family, season } = await seeded();
    await dismissChampionCard(db, grandma.id, family.id, "season", THURSDAY);
    expect(await championCardDismissed(db, grandma.id, family.id, season.id, "postseason")).toBe(false);

    await dismissChampionCard(db, jonah.id, family.id, "postseason", THURSDAY);
    expect(await championCardDismissed(db, jonah.id, family.id, season.id, "postseason")).toBe(true);
    expect(await championCardDismissed(db, jonah.id, family.id, season.id, "season")).toBe(false);
  });

  test("from the action, for the title the card was rendered for", async () => {
    const { db, grandma, family, season } = await seeded();
    await dismissedFromAction({ db, requireMember: async () => grandma, now: () => SUNDAY }, family.id, "postseason");
    expect(await championCardDismissed(db, grandma.id, family.id, season.id, "postseason")).toBe(true);
    expect(await championCardDismissed(db, grandma.id, family.id, season.id, "season")).toBe(false);
  });
});

describe("dismissing", () => {
  test("twice is a no-op: one row, stamped the first time", async () => {
    const { db, grandma, family, season } = await seeded();
    await dismissChampionCard(db, grandma.id, family.id, "season", THURSDAY);
    await dismissChampionCard(db, grandma.id, family.id, "season", SUNDAY);
    expect(await db.select().from(championCardDismissals)).toEqual([
      { memberId: grandma.id, groupId: family.id, seasonId: season.id, title: "season", dismissedAt: THURSDAY },
    ]);
  });

  test("from the action records the signed-in member, in a group of theirs only", async () => {
    const { db, grandma, family, season } = await seeded();
    const route = { db, requireMember: async () => grandma, now: () => SUNDAY };
    const friends = await addGroup(db, "Friends");
    await expect(dismissedFromAction(route, friends.id, "season")).rejects.toBeInstanceOf(InvalidChampionCard);
    await expect(dismissedFromAction(route, String(family.id), "season")).rejects.toBeInstanceOf(InvalidChampionCard);
    expect(await db.select().from(championCardDismissals)).toEqual([]);

    await expect(dismissedFromAction(route, family.id, "national")).rejects.toBeInstanceOf(InvalidChampionCard);
    await dismissedFromAction(route, family.id, "season");
    await dismissedFromAction(route, family.id, "season");
    expect(await championCardDismissed(db, grandma.id, family.id, season.id, "season")).toBe(true);
    expect(await db.select().from(championCardDismissals)).toEqual([
      { memberId: grandma.id, groupId: family.id, seasonId: season.id, title: "season", dismissedAt: SUNDAY },
    ]);
  });
});

test("deleting a member takes their dismissals", async () => {
  const { db, jonah, grandma, family } = await seeded();
  await dismissChampionCard(db, grandma.id, family.id, "season", THURSDAY);
  await dismissChampionCard(db, jonah.id, family.id, "season", THURSDAY);
  await setMemberActive(db, jonah, grandma.id, false);
  await removeMember(db, jonah, grandma.id);
  expect((await db.select().from(championCardDismissals)).map((r) => r.memberId)).toEqual([jonah.id]);
});

test("deleting a group takes its dismissals", async () => {
  const { db, jonah, family } = await seeded();
  const friends = await addGroup(db, "Friends");
  await joinGroup(db, friends, jonah, TUESDAY);
  await dismissChampionCard(db, jonah.id, friends.id, "season", THURSDAY);
  await dismissChampionCard(db, jonah.id, family.id, "season", THURSDAY);
  await deleteGroup(db, jonah, friends.id, "Friends");
  expect((await db.select().from(championCardDismissals)).map((r) => r.groupId)).toEqual([family.id]);
});
