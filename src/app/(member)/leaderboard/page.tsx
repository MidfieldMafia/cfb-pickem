import Link from "next/link";
import { db } from "@/db";
import { AppHeader, LINK } from "@saturday-slate/design-system";

import { cfbd } from "@/lib/cfbd";
import { closeGamesAfter } from "@/lib/push/close-game-after";
import { GroupSwitcher } from "@/components/group-switcher";
import { MemberMenu } from "@/components/member-menu";
import { NoGroup } from "@/components/no-group";
import { WeekLookBand } from "@/components/week-look";
import { championCardDismissed } from "@/lib/champion/card";
import { currentGroupChoice, currentManageHref } from "@/lib/groups/current";
import { requireMember } from "@/lib/members/current";
import { effectiveResult, seasonResult } from "@/lib/results/results";
import { boardStillAlive } from "@/lib/results/still-alive";
import { weeklyContenders, weeklyWinners, weeklyWinSentence } from "@/lib/results/summary";
import { freshSlate } from "@/lib/week/week";
import { championCardDismissAction } from "../actions";
import { ChampionCard } from "./champion-card";
import { LeaderboardTable } from "./leaderboard-table";
import {
  boardStatusLabel,
  boardWeeks,
  gamesLeftLabel,
  movedSince,
  revealHref,
  selectedView,
  stripTiles,
  weekInProgress,
} from "./week-view";
import { LiveWeekCard, RevealCard, WeekStrip } from "./week-strip";
import { WeeklyScoreList } from "./weekly-score";

/**
 * The season standings, computed on every read: nothing here is stored, so a
 * Result Override on the results console changes this table the next time it
 * is opened.
 *
 * Only Weeks whose Deadline has passed and that this group played count
 * (`groupWeeks`), so neither a Week in progress nor one the group sat out
 * appears as a week everyone scored zero in (#332).
 *
 * `?week=` swaps the season table for that one Week's standings. They come
 * out of the same `seasonResult` pass, so a week's board and the season it
 * feeds cannot disagree, and choosing a week costs no further query. Without
 * one — or with a Week that has not been played — it opens on the Week in
 * progress while there is one, and on Season otherwise (#243);
 * `?week=season` asks for Season outright. A finished Week ends in a card to
 * its Reveal (#244), which has a screen of its own at `reveal/`.
 *
 * Once Week 13 is settled the Season board opens on the Regular Season
 * Champion's card (#589), above the table, from the same pass, and the
 * champion's row wears the Trophy. The card's ✕ hides it from that member for
 * the season, on every device (#616); the Trophy stays.
 *
 * Once Week 18 is settled the Postseason board does the same for the
 * Postseason Champion (#640): the same card, titled for the Postseason, its
 * own ✕, and the Trophy on the Postseason board.
 *
 * From Week 14's publish there are two boards (ADR 0002, #610): the Season
 * board stops at Week 13, and the Postseason board starts everyone from zero
 * at Week 14. The Leaderboard then opens on Postseason rather than Season,
 * the Week in progress still first; `?week=postseason` asks for it outright.
 * Before the Postseason's last Week kicks off, the members who can still
 * finish first wear a "Still alive" line on the Postseason board (#590, #612);
 * the Season board no longer does.
 *
 * While a Week is in progress the feed is pulled first, on the Live Board's
 * stale gate, so the standings and the games-left card read the same scores.
 */
export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const member = await requireMember();
  const choice = await currentGroupChoice();
  if (choice === null) return <NoGroup member={member} />;
  const now = new Date();
  const slate = await freshSlate(db(), cfbd, now, closeGamesAfter);
  const season = await seasonResult(db(), choice.current.id, now);
  const played = season.weeks;
  const { week: requested } = await searchParams;
  const view = selectedView(played, requested, season.postseasonOpen);
  // The Week on screen, or null on either board.
  const shown = typeof view === "string" ? null : view;
  const board = typeof view === "string" ? view : null;
  const going = weekInProgress(played);
  // The games are the published Slate's, which is the Week in progress
  // whenever there is one: only the latest played Week can be.
  const left =
    shown !== null && shown === going && slate?.week.id === going.week.id
      ? gamesLeftLabel(slate.games.map((game) => effectiveResult(game, now)))
      : "";
  // Null when nobody played the Week, which is not the same as an empty
  // sentence: interpolating it straight into the footnote puts "null" on the board.
  const won = shown ? weeklyWinSentence(shown.weeklyWin, shown.complete) : null;
  const reveal = revealHref(view);
  // Each board counts only its own Weeks, so its header and its arrows read those alone.
  const onBoard = board ? boardWeeks(played, board) : [];
  const rows = board === "postseason" ? season.postseason : season.leaderboard;
  const arrowsSince = movedSince(onBoard);
  // The board's own champion: the Regular Season Champion on the Season board, the Postseason Champion on the Postseason board.
  const champion = board === "season" ? season.champion : board === "postseason" ? season.postseasonChampion : null;
  // The Trophy marks that champion's row; co-champions share the card instead.
  const championId = champion?.members.length === 1 ? champion.members[0].id : null;
  // The champion's card, unless this member has hidden that title's with its ✕.
  const championCard =
    champion && !(await championCardDismissed(db(), member.id, choice.current.id, season.season.id, champion.title))
      ? champion
      : null;
  // Before the national championship's Week kicks off, who can still finish first on the Postseason board.
  const alive = boardStillAlive(board, rows, played, slate, now);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pb-8">
      <AppHeader
        title="Leaderboard"
        sub={
          typeof view === "string"
            ? `${season.season.year} · ${boardStatusLabel(view, onBoard)}`
            : `${season.season.year} · Week ${view.week.weekNumber} · ${view.complete ? "Final" : "In progress"}`
        }
        right={<MemberMenu member={member} group={<GroupSwitcher choice={choice} />} manage={await currentManageHref()} />}
      />
      <WeekLookBand className="-mt-4" />

      {/* The content under the header: the Welcome Tour's `leaderboard-screen` target. */}
      <div data-tour="leaderboard-screen" className="flex flex-1 flex-col gap-4">
        {played.length > 0 || season.postseasonOpen ? (
          <WeekStrip
            tiles={stripTiles({
              year: season.season.year,
              played,
              boards: { season: season.leaderboard, postseason: season.postseasonOpen ? season.postseason : null },
              viewerId: member.id,
              shown: view,
            })}
          />
        ) : null}

        {left ? (
          <div className="px-4">
            <LiveWeekCard left={left} />
          </div>
        ) : null}

        <section className="px-4">
          {shown ? (
            <>
              <WeeklyScoreList
                scores={shown.scores}
                winners={weeklyWinners(shown.weeklyWin, shown.complete)}
                viewerId={member.id}
                guessers={weeklyContenders(shown.weeklyWin)}
                showMax={!shown.complete}
              />
              {won ? <p className="pt-3 text-sm text-muted-foreground">{won}.</p> : null}
            </>
          ) : (
            <>
              {championCard ? (
                <div className="pb-4">
                  {/* Keyed by group and title, so a ✕ tapped in one group, or on one board, does not hide another's card after a switch. */}
                  <ChampionCard
                    key={`${choice.current.id}-${championCard.title}`}
                    champion={championCard}
                    onDismiss={championCardDismissAction.bind(null, choice.current.id, championCard.title)}
                  />
                </div>
              ) : null}
              <LeaderboardTable rows={rows} viewerId={member.id} championId={championId} stillAlive={alive} />
              {arrowsSince ? (
                <p className="pt-3 text-sm text-muted-foreground">Arrows are places moved since Week {arrowsSince}.</p>
              ) : null}
            </>
          )}
        </section>

        {shown && reveal ? (
          <div className="px-4">
            <RevealCard href={reveal} weekNumber={shown.week.weekNumber} />
          </div>
        ) : null}

        <div className="flex flex-col px-4">
          <Link href="/rules" className={LINK}>
            How scoring and ties work
          </Link>
        </div>
      </div>
    </main>
  );
}
