import { Trophy } from "lucide-react";
import { Pennant } from "@/components/pennant";
import type { Champions, SeasonBox as Box } from "@/lib/history/seasons";
import { plural } from "@/lib/plural";
import type { ScoredMember } from "@/lib/results/json";
import { listNames } from "@/lib/results/summary";

/**
 * One season on History & Records (#618, the canvas's board "History &
 * Records"): the champion card's rust double rules, the year in Chivo, and the
 * Regular Season and Postseason side by side. A crowned half shows the
 * champion's Pennant, name and points, co-champions sharing it; a half still
 * to be decided shows a dashed circle and TBD.
 *
 * `featured` is the season being played, at full size with a trophy over each
 * half; Past champions shows the rest smaller, without them.
 */
export function SeasonBox({ season, featured }: { season: Box<ScoredMember>; featured: boolean }) {
  // Under Past champions' own heading, each year is a level below it.
  const Year = featured ? "h2" : "h3";
  return (
    <section
      aria-label={`The ${season.year} season`}
      className={`flex flex-col border-y-[3px] border-double border-secondary bg-card px-3 text-center ${
        featured ? "gap-3 pt-3.5 pb-4" : "gap-2 pt-2.5 pb-3"
      }`}
    >
      <Year className={`font-display font-black tracking-[0.02em] ${featured ? "text-[28px] leading-8" : "text-xl leading-6"}`}>
        {season.year}
      </Year>
      <div className="grid grid-cols-2 gap-2">
        <Half title="Regular Season" champions={season.regular} when="after the regular season" featured={featured} />
        <Half
          title="Postseason"
          champions={season.postseason}
          when="after the national championship"
          featured={featured}
          className="border-l border-border"
        />
      </div>
    </section>
  );
}

function Half({
  title,
  champions,
  when,
  featured,
  className = "",
}: {
  title: string;
  champions: Champions<ScoredMember> | null;
  when: string;
  featured: boolean;
  className?: string;
}) {
  const tone = champions ? "text-secondary" : "text-muted-foreground";
  const pennant = featured ? 56 : 40;
  const big = featured ? "text-2xl leading-7" : "text-lg leading-[22px]";
  return (
    <div className={`flex min-w-0 flex-col items-center gap-1 ${className}`}>
      {featured ? <Trophy size={20} className={tone} aria-hidden /> : null}
      <p className={`text-[11px] leading-[14px] font-bold tracking-[0.08em] uppercase ${tone}`}>{title}</p>
      {champions ? (
        <>
          <div className="flex flex-wrap justify-center gap-1">
            {champions.members.map((m) => (
              <Pennant key={m.id} avatarId={m.avatarId} name={m.displayName} size={pennant} />
            ))}
          </div>
          <p className={`font-display font-black text-balance break-words ${big}`}>{listNames(champions.members)}</p>
          <p className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">{plural(champions.points, "point")}</p>
        </>
      ) : (
        <>
          <span
            aria-hidden
            className="box-border rounded-full border-2 border-dashed border-border"
            style={{ width: pennant, height: pennant }}
          />
          <p className={`font-display font-black text-muted-foreground ${big}`}>TBD</p>
          <p className="text-[13px] leading-[18px] text-balance text-muted-foreground">{when}</p>
        </>
      )}
    </div>
  );
}
