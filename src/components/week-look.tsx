"use client";

import { Trophy } from "lucide-react";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { LOOK_KEY } from "@/lib/launch";
import { WEEK_LOOKS, type WeekLook } from "@/lib/week/look";
import { billingOf } from "@/lib/week/billing";

/**
 * The Week's Look (`weekLook`), read once by the member layout and handed to
 * every screen under it, server and client alike: the pick flow and the Live
 * Board draw their own headers on the client, so a prop from the layout could
 * not reach them.
 */
const LookContext = createContext<WeekLook | null>(null);

export function WeekLookProvider({ look, children }: { look: WeekLook | null; children: ReactNode }) {
  useEffect(() => {
    // Remembered for the launch screen, which shows before any layout has read
    // the Week: LAUNCH_GUARD puts it on <html> ahead of the first paint.
    try {
      if (look) localStorage.setItem(LOOK_KEY, look);
      else localStorage.removeItem(LOOK_KEY);
    } catch {}
  }, [look]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

export function useWeekLook(): WeekLook | null {
  return useContext(LookContext);
}

/** The band's own height (its `h-7`), for anything that sticks just below it. */
export const BAND_HEIGHT = 28;

/** The words each Look's band reads. */
const LOOK_LABEL: Record<WeekLook, string> = { rivalry: "Rivalry Week", championship: "Championship Week" };

/**
 * The 28px rust strip that reads the Look's name (RIVALRY WEEK, CHAMPIONSHIP
 * WEEK) between two hairlines. Its markup only: `WeekLookBand` decides when it
 * shows on a member screen, and the launch screen's CSS decides there.
 */
export function WeekLookStrip({ look, className = "" }: { look: WeekLook; className?: string }) {
  return (
    <div
      data-look={look}
      className={`flex h-7 shrink-0 items-center justify-center gap-2 bg-secondary text-secondary-foreground ${className}`}
    >
      <span aria-hidden className="h-px w-6 bg-current" />
      <span className="text-xs leading-none font-bold tracking-[0.08em] uppercase">{LOOK_LABEL[look]}</span>
      <span aria-hidden className="h-px w-6 bg-current" />
    </div>
  );
}

/**
 * The band under the launch Wordmark. It paints before any layout has read the
 * Week, so it renders one strip per Look, each marked `data-look`, and
 * `globals.css` shows only the one matching the Look LAUNCH_GUARD put on
 * <html data-look>.
 */
export function LaunchLookStrips({ className = "" }: { className?: string }) {
  return WEEK_LOOKS.map((look) => (
    <WeekLookStrip key={look} look={look} className={`launch-look ${className}`} />
  ));
}

/**
 * The Week's Look band, for directly under a member screen's header. It sticks
 * at the top once the header has scrolled away, so the Look never scrolls off
 * with the content. Nothing at all renders while the Look is off. A screen
 * whose column spaces its children cancels that gap with `className`, so the
 * band meets the header.
 */
export function WeekLookBand({ className = "" }: { className?: string }) {
  const look = useWeekLook();
  if (!look) return null;
  return <WeekLookStrip look={look} className={`sticky top-[env(safe-area-inset-top)] z-10 self-stretch ${className}`} />;
}

/**
 * What a game is billed as above the matchup (`billingOf`): a rivalry's name in Rivalry Week (#591), with "For the
 * <trophy>" under it when the game has one, or a conference championship's
 * short title in Championship Week (#615), which never has a trophy line, or a
 * bowl's short name in any week, which needs no Look and has no trophy line. On
 * Picks it is ruled above and below with the rust double rule; on the game
 * sheet it is the headline, larger and unruled. A title too long for a phone
 * wraps balanced. Nothing renders for a game nothing bills.
 */
export function RivalryTitle({
  game,
  variant,
}: {
  game: { awayTeam: string; homeTeam: string; kickoff: string };
  variant: "picks" | "sheet";
}) {
  const billing = billingOf(useWeekLook(), game);
  if (!billing) return null;
  const picks = variant === "picks";
  return (
    <div
      className={`flex flex-col items-center gap-0.5 text-center ${
        picks ? "border-y-[3px] border-double border-secondary pt-0.5 pb-1" : "px-4 pt-3.5"
      }`}
    >
      <span
        className={`font-display font-black text-balance text-foreground ${picks ? "text-[26px] leading-8" : "text-[28px] leading-[34px]"}`}
      >
        {billing.name}
      </span>
      {billing.trophy ? (
        <span className="inline-flex items-center gap-1.5 text-[13px] leading-[18px] text-muted-foreground">
          <Trophy size={14} aria-hidden />
          For the {billing.trophy}
        </span>
      ) : null}
    </div>
  );
}
