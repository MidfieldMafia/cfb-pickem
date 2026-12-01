"use client";

import Link from "next/link";
import { Book, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { RegularSeasonChampion } from "@/lib/results/json";
import { ChampionCard } from "./champion-card";

/**
 * The Season board's standings with its way into History & Records (#620):
 * the champion card's own link while the card shows, else a link card under
 * the standings, never both. Client-side, so the link card takes the card's
 * place the moment its ✕ is tapped rather than on the next load.
 *
 * `champion` is null when there is none yet or the member hid the card before.
 */
export function SeasonBoard({
  champion,
  onDismiss,
  history,
  children,
}: {
  champion: RegularSeasonChampion | null;
  onDismiss: () => void | Promise<void>;
  /** The group's History & Records. */
  history: string;
  /** The standings. */
  children: ReactNode;
}) {
  const [dismissed, setDismissed] = useState(false);
  const card = dismissed ? null : champion;
  const dismiss = () => {
    setDismissed(true);
    return onDismiss();
  };
  return (
    <>
      {card ? (
        <div className="pb-4">
          <ChampionCard champion={card} onDismiss={dismiss} history={history} />
        </div>
      ) : null}
      {children}
      {card ? null : (
        <Link
          href={history}
          className="tap mt-4 flex min-h-12 items-center gap-2.5 rounded-[14px] border border-border bg-card px-3.5 text-[15px] leading-5 font-semibold no-underline"
        >
          <Book size={18} className="shrink-0 text-secondary" aria-hidden />
          <span className="flex-1">History &amp; Records</span>
          <ChevronRight size={16} className="text-muted-foreground" aria-hidden />
        </Link>
      )}
    </>
  );
}
