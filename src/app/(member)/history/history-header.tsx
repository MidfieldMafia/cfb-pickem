import { AppHeader } from "@saturday-slate/design-system";
import { GroupSwitcher } from "@/components/group-switcher";
import { MemberMenu } from "@/components/member-menu";
import { WeekLookBand } from "@/components/week-look";
import type { Group, Member } from "@/db/schema";
import { currentManageHref, type GroupChoice } from "@/lib/groups/current";
import { historyHref } from "@/lib/history/group";

/**
 * History & Records' header, on the page and on Past champions: the title,
 * the group shown as its sub. The member menu's group switcher is offered
 * only when the page shows the group being looked at: a page opened for
 * another group by `?group=` would not follow a switch. Its History & Records
 * row (#620) is for the group on screen, so it stays on this page's group.
 */
export async function HistoryHeader({
  member,
  choice,
  group,
}: {
  member: Member;
  choice: GroupChoice;
  group: Group;
}) {
  const viewing = group.id === choice.current.id;
  const switcher = viewing ? <GroupSwitcher choice={choice} /> : undefined;
  return (
    <>
      <AppHeader
        title="History & Records"
        sub={group.name}
        right={
          <MemberMenu
            member={member}
            group={switcher}
            manage={await currentManageHref()}
            history={historyHref("/history", viewing ? null : group.id)}
          />
        }
      />
      <WeekLookBand className="-mt-4" />
    </>
  );
}
