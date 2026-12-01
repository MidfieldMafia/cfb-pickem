/**
 * History & Records' read (#618, #619): every season graded for one group,
 * then cut by `./seasons` into the featured box and Past champions, and by
 * `./records` into the Records.
 */
import "server-only";
import { asc } from "drizzle-orm";
import { seasons } from "@/db/schema";
import type { Db } from "@/db/types";
import type { ScoredMember } from "@/lib/results/json";
import { groupSeasonGrading } from "@/lib/results/results";
import { history, type GroupSeason, type History } from "./seasons";

/**
 * Every season `groupId` could have played, graded on read like the
 * Leaderboard, so a Result Override or a member leaving moves a title or a
 * record here too. Every season is graded: there is one a year, and only
 * those played in the app exist.
 */
export async function groupSeasons(db: Db, groupId: number, now: Date = new Date()): Promise<GroupSeason<ScoredMember>[]> {
  const all = await db.select().from(seasons).orderBy(asc(seasons.year));
  return Promise.all(all.map((season) => groupSeasonGrading(db, groupId, season, now)));
}

/** `groupId`'s History & Records: its champions, season by season. */
export async function groupHistory(db: Db, groupId: number, now: Date = new Date()): Promise<History<ScoredMember>> {
  return history(await groupSeasons(db, groupId, now));
}
