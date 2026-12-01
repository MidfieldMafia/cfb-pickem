import { notFound } from "next/navigation";
import { BackLink } from "@saturday-slate/design-system";
import { db } from "@/db";
import { NoGroup } from "@/components/no-group";
import { currentGroupChoice } from "@/lib/groups/current";
import { historyGroup, historyHref } from "@/lib/history/group";
import { groupHistory } from "@/lib/history/read";
import { requireMember } from "@/lib/members/current";
import { HistoryHeader } from "../history-header";
import { SeasonBox } from "../season-box";

/**
 * Past champions (#618): every season before the one being played, newest
 * first, in History & Records' frame at a smaller size. The group is chosen
 * and refused as on History & Records, and back keeps it.
 */
export default async function PastChampions({ searchParams }: { searchParams: Promise<{ group?: string | string[] }> }) {
  const member = await requireMember();
  const choice = await currentGroupChoice();
  if (choice === null) return <NoGroup member={member} />;
  const { group: requested } = await searchParams;
  const group = historyGroup(choice, requested);
  if (group === null) notFound();
  const { past } = await groupHistory(db(), group.id);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pb-8">
      <HistoryHeader member={member} choice={choice} group={group} />
      <div className="flex flex-col gap-3.5 px-4">
        <div className="flex flex-col gap-0.5">
          <BackLink href={historyHref("/history", requested === undefined ? null : group.id)} className="self-start">
            History &amp; Records
          </BackLink>
          <h2 className="font-display text-2xl leading-[30px] font-black">Past champions</h2>
        </div>
        {past.length > 0 ? (
          past.map((season) => <SeasonBox key={season.year} season={season} featured={false} />)
        ) : (
          <p className="text-sm text-muted-foreground">No season has finished yet.</p>
        )}
      </div>
    </main>
  );
}
