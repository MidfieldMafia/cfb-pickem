import { AppHeader } from "@saturday-slate/design-system";
import { db } from "@/db";
import { GroupSwitcher } from "@/components/group-switcher";
import { MemberMenu } from "@/components/member-menu";
import { NoGroup } from "@/components/no-group";
import { WeekLookBand } from "@/components/week-look";
import { chatThread, markRead, mentionPeople } from "@/lib/chat/chat";
import { toChatStateJson } from "@/lib/chat/json";
import { currentGroupChoice, currentManageHref } from "@/lib/groups/current";
import { requireMember } from "@/lib/members/current";
import { pinnedChampion } from "@/lib/champion/banner";
import { seasonResult } from "@/lib/results/results";
import { plural } from "@/lib/plural";
import { toMemberJson } from "@/lib/slate/json";
import { publishedWeekNumbers } from "@/lib/slate/slate";
import { ChampionBanner } from "./champion-banner";
import { ChatThread } from "./chat-thread";

/**
 * Chat (#248): the Group's thread for the season, on a tab of its own. Rendered
 * once here from the same read `GET /api/chat` answers, then kept fresh by the
 * screen's own polling. Opening it is reading it, so the marker behind the
 * tab's badge moves here too.
 *
 * `data-own-scroll` holds the page to the viewport (globals.css): the thread
 * scrolls inside its own box, so the composer stays above the bottom nav.
 */
export default async function Chat() {
  const member = await requireMember();
  const choice = await currentGroupChoice();
  if (choice === null) return <NoGroup member={member} />;
  const group = choice.current;
  const now = new Date();
  // `people` is the Group's active Members now, the same count the header has always shown.
  const [thread, people, result] = await Promise.all([
    chatThread(db(), member, group.id),
    mentionPeople(db(), member, group.id),
    seasonResult(db(), group.id, now),
  ]);
  // Read only when the Regular Season Champion's banner may still be pinned: Chat before Week 13 settles, or once the Postseason Champion is crowned, pays nothing for it.
  const published = result.champion && !result.postseasonChampion ? await publishedWeekNumbers(db(), result.season) : [];
  const pinned = pinnedChampion(result, published);
  await markRead(db(), member.id, group.id, thread);
  const members = people.length;

  return (
    <main data-own-scroll className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col">
      <div className="border-b border-border">
        <AppHeader
          title="Chat"
          sub={`${group.name} · ${plural(members, "member")}`}
          right={<MemberMenu member={member} group={<GroupSwitcher choice={choice} />} manage={await currentManageHref()} />}
        />
      </div>
      <WeekLookBand />
      {/* From Week 13 settling until Championship Week's slate is published, the Regular Season Champion is pinned above the thread (#589, #611); from Week 18 settling, the Postseason Champion (#640). */}
      {pinned ? (
        <div className="shrink-0 px-4 pt-3">
          <ChampionBanner champion={pinned} />
        </div>
      ) : null}
      {/* The thread and its composer: the Welcome Tour's `chat-screen` target. `min-h-0` keeps the thread scrolling inside its own box. */}
      <div data-tour="chat-screen" className="flex min-h-0 flex-1 flex-col">
        {/* Keyed on the Group, so switching boards starts the thread, its poll and its draft afresh. */}
        <ChatThread
          key={group.id}
          initial={toChatStateJson(thread, now)}
          viewer={toMemberJson(member)}
          groupId={group.id}
          groupName={group.name}
          people={people}
        />
      </div>
    </main>
  );
}
