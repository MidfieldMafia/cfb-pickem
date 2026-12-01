/**
 * History & Records' read (#618): every season graded for one group, then cut
 * by `./seasons` into the featured box and Past champions.
 */
import "server-only";
import { asc } from "drizzle-orm";
import { seasons } from "@/db/schema";
import type { Db } from "@/db/types";
import type { ScoredMember } from "@/lib/results/json";
import { groupSeasonGrading } from "@/lib/results/results";
import { history, type History } from "./seasons";

/**
 * `groupId`'s History & Records, graded on read like the Leaderboard, so a
 * Result Override or a member leaving moves a title here too. Every season is
 * graded: there is one a year, and only those played in the app exist.
 */
export async function groupHistory(db: Db, groupId: number, now: Date = new Date()): Promise<History<ScoredMember>> {
  const all = await db.select().from(seasons).orderBy(asc(seasons.year));
  const graded = await Promise.all(all.map((season) => groupSeasonGrading(db, groupId, season, now)));
  return history(
    graded.map(({ season, graded: result, candidates, members }) => ({ year: season.year, graded: result, candidates, named: members })),
  );
}
