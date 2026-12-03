import { notFound } from "next/navigation";
import { BackLink } from "@saturday-slate/design-system";
import { db } from "@/db";
import { NoGroup } from "@/components/no-group";
import { Pennant } from "@/components/pennant";
import { currentGroupChoice } from "@/lib/groups/current";
import { historyGroup, historyHref } from "@/lib/history/group";
import { groupSeasons } from "@/lib/history/read";
import { records, type Mark } from "@/lib/history/records";
import { requireMember } from "@/lib/members/current";
import type { ScoredMember } from "@/lib/results/json";
import { HistoryHeader } from "../history-header";

/**
 * Records (#619, the canvas's board "Records"): each record a row, its best
 * Week beside its best regular season, all-time across the group's app
 * seasons. The group is chosen and refused as on History & Records, and back
 * keeps it. Graded on every read, like the Leaderboard. A record whose name
 * does not explain itself carries one muted line under it (#636).
 */
export default async function Records({ searchParams }: { searchParams: Promise<{ group?: string | string[] }> }) {
  const member = await requireMember();
  const choice = await currentGroupChoice();
  if (choice === null) return <NoGroup member={member} />;
  const { group: requested } = await searchParams;
  const group = historyGroup(choice, requested);
  if (group === null) notFound();
  const rows = records(await groupSeasons(db(), group.id));

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pb-8">
      <HistoryHeader member={member} choice={choice} group={group} />
      <div className="flex flex-col gap-3.5 px-4">
        <div className="flex flex-col gap-0.5">
          <BackLink href={historyHref("/history", requested === undefined ? null : group.id)} className="self-start">
            History &amp; Records
          </BackLink>
          <h2 className="font-display text-2xl leading-[30px] font-black">Records</h2>
        </div>
        <ul className="overflow-hidden rounded-[14px] border border-border bg-card">
          {rows.map((row) => (
            <li key={row.name} className="grid gap-1.5 border-t border-border px-3 py-2.5 first:border-t-0">
              <div className="grid gap-0.5">
                <h3 className="text-[11px] leading-[14px] font-bold tracking-[0.08em] text-secondary uppercase">{row.name}</h3>
                {row.note ? <p className="text-xs leading-4 text-muted-foreground">{row.note}</p> : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Column label="Week" mark={row.week} none={row.hasWeek ? "No holder yet" : "No Week record"} />
                <Column label="Season" mark={row.season} none={row.hasSeason ? "No holder yet" : "No Season record"} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

/** One column of a record: its figure and unit, the holders' Pennants and names, and when; a muted dash without one. */
function Column({ label, mark, none }: { label: string; mark: Mark<ScoredMember> | null; none: string }) {
  return (
    <div className="grid min-w-0 content-start gap-0.5">
      <p className="text-[11px] leading-[14px] text-muted-foreground">{label}</p>
      {mark ? (
        <>
          <p className="flex items-baseline gap-1">
            <span className="font-display text-xl leading-6 font-black tabular-nums">{mark.value}</span>
            {mark.unit ? <span className="text-xs text-muted-foreground">{mark.unit}</span> : null}
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {mark.holders.map(({ member }) => (
              <Pennant key={member.id} avatarId={member.avatarId} name={member.displayName} size={20} />
            ))}
            <p className="min-w-0 text-[13px] leading-[18px] font-semibold break-words">
              {mark.holders.map(({ member, left }, i) => (
                <span key={member.id}>
                  {joiner(i, mark.holders.length)}
                  <span className={left ? "text-muted-foreground" : undefined}>
                    {member.displayName}
                    {left ? " · left the group" : null}
                  </span>
                </span>
              ))}
            </p>
          </div>
          <p className="text-xs leading-4 text-muted-foreground">{mark.when}</p>
        </>
      ) : (
        <p className="font-display text-xl leading-6 font-black text-muted-foreground">
          <span aria-hidden>—</span>
          <span className="sr-only">{none}</span>
        </p>
      )}
    </div>
  );
}

/** What comes before the `i`th of `count` names: nothing, ", " or " and ", as `andJoin` joins them. */
function joiner(i: number, count: number): string {
  if (i === 0) return "";
  return i === count - 1 ? " and " : ", ";
}
