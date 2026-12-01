"use client";

import Link from "next/link";
import { ChevronRight, Trophy, X } from "lucide-react";
import { useState } from "react";
import { Pennant } from "@/components/pennant";
import { plural } from "@/lib/plural";
import type { RegularSeasonChampion } from "@/lib/results/json";
import { championLabel, championSentence, listNames } from "@/lib/results/summary";

/**
 * The Regular Season Champion at the top of the Season board (#589, design B
 * of #587, "the program page"): paper ruled top and bottom in the rivalry
 * titles' rust double rule, a trophy, the title, each champion's Pennant, the
 * name in Chivo and the points. Co-champions share the one card.
 *
 * "Corrected" is the one line ever added under the points: a Result Override
 * standing over a feed's final is what crowned them (`SeasonResult.champion`).
 *
 * The ✕ in the top-right corner (#616) hides the card at once and fires
 * `onDismiss`, which records it for good on the server. A write that fails
 * still leaves it hidden until the next load, as a Tour's dismissal does.
 *
 * Its last line is the way into the group's History & Records (#620).
 */
export function ChampionCard({
  champion,
  onDismiss,
  history,
}: {
  champion: RegularSeasonChampion;
  onDismiss: () => void | Promise<void>;
  /** The group's History & Records. */
  history: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const { members, points, corrected } = champion;
  const dismiss = () => {
    setHidden(true);
    Promise.resolve(onDismiss()).catch(() => {});
  };
  return (
    <section
      aria-label={championSentence(members)}
      className="relative flex flex-col items-center gap-1 border-y-[3px] border-double border-secondary bg-card p-3 text-center"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide the champion card"
        className="absolute top-0 right-0 grid size-11 place-items-center text-muted-foreground"
      >
        <X size={18} aria-hidden />
      </button>
      <Trophy size={22} className="text-secondary" aria-hidden />
      <p className="text-xs leading-4 font-bold tracking-[0.08em] text-secondary uppercase">{championLabel(members)}</p>
      <div className="flex gap-2">
        {members.map((m) => (
          <Pennant key={m.id} avatarId={m.avatarId} name={m.displayName} size={56} />
        ))}
      </div>
      <p className="font-display text-[30px] leading-[34px] font-black text-balance">{listNames(members)}</p>
      <p className="text-sm text-muted-foreground tabular-nums">{plural(points, "point")}</p>
      {corrected ? <p className="text-xs text-muted-foreground">Corrected</p> : null}
      <Link href={history} className="tap inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline">
        History &amp; Records
        <ChevronRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
