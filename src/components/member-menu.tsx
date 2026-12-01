import type { ReactNode } from "react";
import Link from "next/link";
import { Book, MessageSquare, Settings } from "lucide-react";
import { findAvatar } from "@/lib/avatars";
import { MENU_ROW, MemberMenu as DSMemberMenu } from "@saturday-slate/design-system";
import type { MemberJson } from "@/lib/slate/json";
import { WhatsNewMenuRow } from "./whats-new";

/**
 * Resolves the member's avatar and forwards to the design system's presentational
 * `MemberMenu`, with History & Records for the group being viewed (#620), the
 * What's new row that reopens the modal, Settings (#454), and Send feedback
 * (#337) — otherwise only at the foot of the You screen.
 */
export function MemberMenu({
  member,
  group,
  manage,
  history,
}: {
  member: Pick<MemberJson, "avatarId" | "displayName">;
  group?: ReactNode;
  manage?: string | null;
  /** The viewed group's History & Records, from `currentHistoryHref`; no row for a member in no group. */
  history?: string | null;
}) {
  return (
    <DSMemberMenu avatar={findAvatar(member.avatarId)} displayName={member.displayName} group={group} manage={manage}>
      {history ? (
        <Link href={history} className={MENU_ROW}>
          <Book size={16} className="shrink-0 text-secondary" aria-hidden />
          History &amp; Records
        </Link>
      ) : null}
      <WhatsNewMenuRow />
      <Link href="/settings" className={MENU_ROW}>
        <Settings size={16} className="shrink-0 text-primary" aria-hidden />
        Settings
      </Link>
      <Link href="/you/feedback" className={MENU_ROW}>
        <MessageSquare size={16} className="shrink-0 text-primary" aria-hidden />
        Send feedback
      </Link>
    </DSMemberMenu>
  );
}
