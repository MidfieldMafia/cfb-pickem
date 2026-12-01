import Link from "next/link";
import { notFound } from "next/navigation";
import { Book, ChevronRight, Trophy } from "lucide-react";
import { db } from "@/db";
import { NoGroup } from "@/components/no-group";
import { currentGroupChoice } from "@/lib/groups/current";
import { historyGroup, historyHref } from "@/lib/history/group";
import { groupSeasons } from "@/lib/history/read";
import { bestWeekLine, records } from "@/lib/history/records";
import { history, pastYears } from "@/lib/history/seasons";
import { requireMember } from "@/lib/members/current";
import { HistoryHeader } from "./history-header";
import { SeasonBox } from "./season-box";

/**
 * History & Records (#618): one group's champions, the lasting home of the
 * Regular Season Champion once its card is dismissed and its Chat banner
 * unpinned. The season being played sits in the featured box; a Past
 * champions card leads to every finished season once there is one.
 *
 * The group is the request's `?group=` when given, so a link can open any of
 * the member's groups, else the one they are looking at. A group they are not
 * in is refused, never swapped for theirs.
 *
 * Graded on every read (`groupSeasons`), like the Leaderboard, once for both
 * the champions and the Records button's best Week (#619).
 */
export default async function History({ searchParams }: { searchParams: Promise<{ group?: string | string[] }> }) {
  const member = await requireMember();
  const choice = await currentGroupChoice();
  if (choice === null) return <NoGroup member={member} />;
  const { group: requested } = await searchParams;
  const group = historyGroup(choice, requested);
  if (group === null) notFound();
  const seasons = await groupSeasons(db(), group.id);
  const { featured, past } = history(seasons);
  const bestWeek = bestWeekLine(records(seasons));
  const asked = requested === undefined ? null : group.id;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pb-8">
      <HistoryHeader member={member} choice={choice} group={group} />
      <div className="flex flex-col gap-3.5 px-4">
        {featured ? <SeasonBox season={featured} featured /> : null}
        <Link
          href={historyHref("/history/records", asked)}
          className="flex min-h-16 items-center gap-3 rounded-[14px] border border-border bg-card px-3.5 py-3"
        >
          <Book size={22} className="shrink-0 text-secondary" aria-hidden />
          <span className="grid flex-1">
            <span className="font-display text-xl leading-6 font-black">Records</span>
            <span className="text-[13px] leading-[18px] text-muted-foreground">{bestWeek ?? "No Week settled yet"}</span>
          </span>
          <ChevronRight size={18} className="text-muted-foreground" aria-hidden />
        </Link>
        {past.length > 0 ? (
          <Link
            href={historyHref("/history/past", asked)}
            className="flex min-h-16 items-center gap-3 rounded-[14px] border border-border bg-card px-3.5 py-3"
          >
            <Trophy size={22} className="shrink-0 text-secondary" aria-hidden />
            <span className="grid flex-1">
              <span className="font-display text-xl leading-6 font-black">Past champions</span>
              <span className="text-[13px] leading-[18px] text-muted-foreground">{pastYears(past)}</span>
            </span>
            <ChevronRight size={18} className="text-muted-foreground" aria-hidden />
          </Link>
        ) : null}
      </div>
    </main>
  );
}
