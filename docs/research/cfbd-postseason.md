# The postseason in CFBD and the 2026–27 calendar

Research for #604 (map #602). The question: how CFBD exposes bowls and the College
Football Playoff, and what the 2026–27 dates are, so the map can decide how postseason
games map onto app Weeks. Today an app Week equals a CFBD `regular` week number, and
`src/lib/cfbd/http.ts` hardcodes `seasonType: "regular"` on every call.

Researched 2026-11-29. Each claim carries one label:

- **[SPEC]**: the live OpenAPI spec, `https://api.collegefootballdata.com/api-docs.json`
  (version **5.34.1** at fetch time).
- **[OBSERVED]**: a real call made for this ticket with the project's Tier 3 key, on
  2026-11-29. About 22 calls in all. The 2025–26 postseason is the complete sample;
  the 2026–27 postseason had not started.
- **[CFP]**: collegefootballplayoff.com, the CFP's own pages.
- **[ESPN]**: ESPN's press room. ESPN Events owns and operates many of the bowls and
  broadcasts most of them, so its schedule release is first-party for those games.
  (This is a press release, not ESPN's unofficial API, which the project never uses.)
- **[AGG]**: fbschedules.com, an aggregator. Used only for the bowls ESPN does not air,
  where no first-party list was reachable. Treat these as secondary.

## Summary

- **Every FBS bowl and every CFP game sits in `seasonType: "postseason"`, `week: 1`.**
  In 2025–26 that one week held all 46 FBS postseason games, from Dec 13 to the Jan 19
  National Championship, five calendar weeks of games. [OBSERVED]
- **The CFBD calendar has one postseason week.** 2026's runs from 2026-12-12T08:00Z to
  2027-01-28T07:59Z. The regular season is weeks 1–15. [OBSERVED]
- **Army–Navy is `regular` week 15 in 2026** (Sat Dec 12, 20:00Z, MetLife Stadium). Its
  kickoff falls *after* the calendar's week 15 ends (Dec 12 07:59Z), inside the
  postseason window. 2025 did the same (regular week 16, after week 16's end). So mapping
  a game to a week by date against `/calendar` misfiles Army–Navy; use the game's own
  `week`/`seasonType`. [OBSERVED]
- **Conference championships are `regular` week 14 in 2026** (Dec 4–5). [OBSERVED]
- **CFP games carry a `playoff` object on `/games`**: `competition: "cfp"`, `format`,
  `round` (`first_round | quarterfinal | semifinal | championship`), `roundName`,
  `bracketSlot` (`FR1`–`FR4`, `QF1`–`QF4`, `SF1`, `SF2`, `CH`), `homeSeed`, `awaySeed`,
  `bowlName`. It is `null` on every other bowl. `notes` holds the long bowl title on every
  bowl. [SPEC] [OBSERVED]
- **A bracket endpoint exists: `GET /playoffs/cfp?year=`** (plus `/playoffs/cfp/games`
  and `/playoffs/cfp/participants`). For 2026 it already returns the full 11-matchup
  skeleton: seeds on first-round slots, `participant: null`, and later-round slots
  pointing at their feeder by `source: { matchupId, bracketSlot, outcome: "winner" }`.
  This is the placeholder for an undecided matchup. [SPEC] [OBSERVED]
- **`/games` has no 2026 postseason games yet** (empty array on 2026-11-29), even though
  every date is announced. Undecided matchups do not appear on `/games` as TBD rows;
  they appear only in the bracket endpoint until CFBD creates the game. [OBSERVED]
- **Lines, play-by-play and live plays all cover bowls.** `/lines` had lines for all 50
  postseason-week-1 games involving FBS or FCS teams in 2025; `/plays` and
  `/live/plays?gameId=` both serve CFP games. `/scoreboard` takes no `seasonType`; whether
  it lists bowls in December is not yet observed. [OBSERVED] [SPEC]
- **2026–27 CFP: 12 teams.** First Round Fri Dec 18 (one game) and Sat Dec 19 (three) on
  campus. Quarterfinals Wed Dec 30 (Fiesta) and Fri Jan 1 (Cotton, Peach, Rose).
  Semifinals Thu Jan 14 (Orange) and Fri Jan 15 (Sugar). National Championship Mon
  Jan 25, 2027, 7:30 p.m. ET, Allegiant Stadium, Las Vegas. Selection Day Sun Dec 6. [CFP]
- **48 postseason games across 19 dates**, Dec 12 to Jan 25, with no game on Dec 13, 14,
  17, 20, 25, 27 or Jan 3–13. Table in §5. [ESPN] [AGG]

## 1. Week numbering

### The calendar [OBSERVED]

`GET /calendar?year=2026` returns 16 entries: `regular` weeks 1–15 and one `postseason`
week 1.

| Entry | `startDate` | `endDate` |
| --- | --- | --- |
| regular 13 | 2026-11-23T08:00Z | 2026-11-30T07:59Z |
| regular 14 | 2026-11-30T08:00Z | 2026-12-07T07:59Z |
| regular 15 | 2026-12-07T08:00Z | 2026-12-12T07:59Z |
| postseason 1 | 2026-12-12T08:00Z | 2027-01-28T07:59Z |

2025 had the same shape with one more regular week: regular 1–16, then postseason 1 from
2025-12-13T08:00Z to 2026-01-21T07:59Z.

The postseason window opens at 08:00Z on the Saturday of Army–Navy, so the window
boundary is not a week of games: regular week 15 in 2026 is a five-day window holding a
single game.

### What the games say [OBSERVED]

`GET /games?year=2025&seasonType=postseason` returned 86 games:

| `week` | Games | What |
| --- | --- | --- |
| 13 | 24 | Division II and III playoff first rounds (Nov 22) |
| 14 | 8 | Division III second round (Nov 29) |
| 1 | 54 | Every FBS bowl, every CFP game, the Celebration Bowl, the FCS semifinals and final, the D-II final, the D-III semifinals and final |

With `classification=fbs` the same call returns **46 games, all week 1**. Lower-division
playoff rounds are the only postseason games numbered otherwise, and they are
`ii`/`iii` games the app never reads. An FBS postseason query therefore returns one
week of 46 games spanning Dec 13, 2025 to Jan 19, 2026 (ET).

Army–Navy 2025 (`401762521`) was `regular` week 16, kickoff 2025-12-13T20:00Z: after
calendar week 16 ended and inside postseason week 1. Army–Navy 2026 (`401862844`) is
`regular` week 15, 2026-12-12T20:00Z, Army home, MetLife Stadium, the only game in that
week. Its `notes` is `null`.

Conference championships: 2025 regular week 15, 2026 regular week 14 (ten games,
Dec 4–5, each with `notes` such as `"SEC Championship"`). This settles the open
question in `collegefootballdata-api.md` §4.

## 2. How CFP games are identified

### On `/games` [SPEC] [OBSERVED]

`Game.playoff` is a nullable `GamePlayoff`:

```json
"playoff": {
  "competition": "cfp",
  "format": "twelve_team_2025",
  "round": "championship",
  "roundName": "National Championship",
  "bracketSlot": "CH",
  "homeSeed": 1,
  "awaySeed": 10,
  "bowlName": "College Football Playoff National Championship Presented by AT&T"
}
```

That is the 2025 title game as returned (`401769076`, Indiana 27, Miami 21). In 2025
exactly 11 games had a non-null `playoff`; the other 35 FBS bowls had `playoff: null`.

| Round | Slots | 2025 `bowlName` | 2025 `notes` |
| --- | --- | --- | --- |
| `first_round` | FR1–FR4 | `"College Football Playoff First Round Game"` | same |
| `quarterfinal` | QF1–QF4 | `"Rose Bowl"`, `"Orange Bowl"`, `"Cotton Bowl"`, `"Sugar Bowl"` | `"College Football Playoff Quarterfinal at the Rose Bowl Presented by Prudential"` etc. |
| `semifinal` | SF1, SF2 | `"Peach Bowl"`, `"Fiesta Bowl"` | `"College Football Playoff Semifinal at the Chick-fil-A Peach Bowl"` etc. |
| `championship` | CH | the full title | same |

- `bowlName` is the short bowl name; `notes` is the long sponsored title. Non-CFP bowls
  carry only `notes` (e.g. `"Wasabi Fenway Bowl"`).
- Seeds: `homeSeed`/`awaySeed` are the CFP seeds. Home is the higher seed in every 2025
  game, including the neutral-site ones.
- `neutralSite` is `false` for first-round games (campus) and `true` for the rest.
- `format` changes by year: `"twelve_team_2025"` last season, `"twelve_team_2026"` this.
- `round` is the stable key. `bracketSlot` is stable within a format: FR1 is 5 v 12,
  FR2 6 v 11, FR3 7 v 10, FR4 8 v 9.

### The bracket endpoint [SPEC] [OBSERVED]

`GET /playoffs/cfp?year=` returns a `CfpPlayoff`: `season`, `format`, `teamCount`,
`status` (`scheduled | selected | in_progress | completed`), `participants`, `rounds`
(each with `matchups`) and `champion`. `GET /playoffs/cfp/games?year=&round=` returns
the matchups flat. Each `PlayoffMatchup` has `id` (a bracket id, not a game id),
`bracketSlot`, `round`, `startDate`, `bowlName`, two `slots`, `game` (a
`PlayoffLinkedGame` carrying the real CFBD game `id` and scores, or `null`) and
`advancesTo { matchupId, bracketSlot, position }`.

For 2025 it returned `status: "completed"`, `champion: Indiana`, and every matchup linked
to its game.

## 3. Matchups before teams are decided

**On `/games`: no.** On 2026-11-29 `GET /games?year=2026&seasonType=postseason` returned
`[]`, and `GET /games/schedule?year=2026&seasonType=postseason&week=1` returned the
window with `"games": []`. No bowl, not even the fixed-date National Championship, has a
game row yet. [OBSERVED] When CFBD creates them is not documented; Selection Day (Dec 6)
is the obvious trigger and should be checked on Dec 7.

**On `/playoffs/cfp`: yes, as a skeleton.** For 2026 (`format: "twelve_team_2026"`,
`teamCount: 12`, `status: "scheduled"`, `participants: []`) every matchup exists now:
[OBSERVED]

| Slot | Slots (seed / feeder) | Advances to | `startDate` |
| --- | --- | --- | --- |
| FR1 | 5 v 12 | QF2 pos 2 | null |
| FR2 | 6 v 11 | QF4 pos 2 | null |
| FR3 | 7 v 10 | QF3 pos 2 | null |
| FR4 | 8 v 9 | QF1 pos 2 | null |
| QF1 | 1 v winner FR4 | SF1 pos 1 | null |
| QF2 | 4 v winner FR1 | SF1 pos 2 | null |
| QF3 | 2 v winner FR3 | SF2 pos 1 | null |
| QF4 | 3 v winner FR2 | SF2 pos 2 | null |
| SF1 | winner QF1 v winner QF2 | CH pos 1 | null |
| SF2 | winner QF3 v winner QF4 | CH pos 2 | null |
| CH | winner SF1 v winner SF2 | — | 2027-01-26T00:30Z |

The placeholder for an undecided team is a slot with `participant: null` and either a
`seed` (first round, and the bye seeds in the quarterfinals) or a `source` naming the
feeder matchup and `"outcome": "winner"`. Only CH has a date and `bowlName` so far; the
other `bowlName`s are `null` because the CFP assigns the Jan 1 bowls to slots on
Selection Day.

In the 2025 bracket a later-round slot keeps its `source` after the team is known
(`participant` fills in, `source` stays), so the feeder chain is readable after the fact.

## 4. Scores, plays and lines for bowls

- **`/lines`**: `?year=2025&seasonType=postseason` returned 50 games, every one with
  lines (Bovada, DraftKings): all 46 FBS games, the Celebration Bowl, the FCS semifinals
  and final. Only the four D-II/D-III games in week 1 had none. [OBSERVED]
- **`/plays`**: `?year=2025&seasonType=postseason&week=1&team=Indiana` returned 487
  plays across Indiana's three CFP games. [OBSERVED]
- **`/live/plays?gameId=`** takes only a game id, no season type [SPEC], and returned the
  usual shape for the 2025 title game (`status: "Final"`, line scores, drives). [OBSERVED]
  Its live behaviour during a bowl has not been watched.
- **`/games/media`** returned 92 postseason entries for 2025. [OBSERVED]
- **`/scoreboard`** takes only `classification` and `conference`, no year, week or season
  type; "Returns current scoreboard data." [SPEC] On 2026-11-29 it returned 69 FBS games
  from Nov 25–29. Whether its "current" window moves into the postseason and lists bowls
  is **not yet observed**. The first chance is the Salute to Veterans Bowl on Tue Dec 15
  (the Dec 12 Celebration Bowl is FCS and would need `classification=fcs`).

## 5. The 2026–27 calendar

### CFP format [CFP]

The Management Committee kept the **12-team** format for 2026–27 (announced
2026-01-23): conference champions plus the Selection Committee's final ranking. Seeds 1–4
get byes; seeds 5–12 play first-round games hosted by the higher seed (12 at 5, 11 at 6,
10 at 7, 9 at 8). Quarterfinals and semifinals rotate among the Cotton, Fiesta, Orange,
Peach, Rose and Sugar Bowls. The CFP site already lists a 24-team format beginning in
2027–28; that does not affect this season.

### CFP dates [CFP]

| Round | Date | ET | Site | TV |
| --- | --- | --- | --- | --- |
| First Round | Fri Dec 18, 2026 | 8 p.m. | campus | ESPN |
| First Round | Sat Dec 19 | noon | campus | ABC & ESPN |
| First Round | Sat Dec 19 | 3:30 p.m. | campus | TNT, truTV, HBO Max |
| First Round | Sat Dec 19 | 7:30 p.m. | campus | TNT, truTV, HBO Max |
| Quarterfinal | Wed Dec 30 | 7:30 p.m. | Vrbo Fiesta Bowl, Glendale | TNT, truTV, HBO Max |
| Quarterfinal | Fri Jan 1, 2027 | noon, 4 p.m., 8 p.m. | Cotton, Peach and Rose Bowls, windows assigned on Selection Day | TNT / ABC & ESPN / ESPN |
| Semifinal | Thu Jan 14 | 7:30 p.m. | Capital One Orange Bowl, Miami Gardens | TNT, truTV, HBO Max |
| Semifinal | Fri Jan 15 | 7:30 p.m. | Allstate Sugar Bowl, New Orleans | ABC & ESPN |
| National Championship | Mon Jan 25 | 7:30 p.m. | Allegiant Stadium, Las Vegas | ABC & ESPN |

Selection Day, when first-round sites and the Jan 1 bowl windows are set, is Sun Dec 6.
CFBD's bracket has the title game at 2027-01-26T00:30Z, which is 7:30 p.m. ET on Jan 25.
[OBSERVED]

### Every postseason game by date

32 bowls from ESPN's release [ESPN], the 11 CFP games [CFP], and five bowls ESPN does not
air from fbschedules.com [AGG]: San Juan (CBSSN), Poinsettia, Holiday and Arizona (The
CW), Sun (CBS). The aggregator's full list has 48 games; its June 3 article said a
tentative 46, before the San Juan and Poinsettia Bowls appeared. All times ET.

| Date | Games | What |
| --- | --- | --- |
| Sat Dec 12 | 1 | Celebration (FCS). Army–Navy, 3 p.m. CBS, is regular week 15, not a bowl |
| Tue Dec 15 | 2 | Salute to Veterans, Frisco Football Classic |
| Wed Dec 16 | 1 | San Juan [AGG] |
| Fri Dec 18 | 3 | Boca Raton, Gasparilla, **CFP First Round** |
| Sat Dec 19 | 3 | **CFP First Round ×3** |
| Mon Dec 21 | 2 | Myrtle Beach, Famous Idaho Potato |
| Tue Dec 22 | 3 | Puerto Rico, Cure, Independence |
| Wed Dec 23 | 4 | New Orleans, Armed Forces, Poinsettia [AGG], Frisco |
| Thu Dec 24 | 2 | New Mexico, Hawai'i |
| Sat Dec 26 | 5 | Pinstripe, Fenway, Duke's Mayo, 68 Ventures, Cactus |
| Mon Dec 28 | 2 | Military, Holiday [AGG] |
| Tue Dec 29 | 3 | Birmingham, Pop-Tarts, Alamo |
| Wed Dec 30 | 3 | Gator, Music City, **CFP QF Fiesta** |
| Thu Dec 31 | 4 | ReliaQuest, Sun [AGG], Las Vegas, Texas |
| Fri Jan 1 | 3 | **CFP QF Cotton, Peach, Rose** |
| Sat Jan 2 | 4 | Citrus, First Responder, Arizona [AGG], Liberty |
| Thu Jan 14 | 1 | **CFP SF Orange** |
| Fri Jan 15 | 1 | **CFP SF Sugar** |
| Mon Jan 25 | 1 | **CFP National Championship** |

48 games: 11 CFP, 36 other FBS bowls, the Celebration Bowl. Games fall on 19 dates, and
on 15 of the 19 days from Dec 15 to Jan 2. The days after Dec 12 with no game are
Dec 13, 14, 17, 20, 25 and 27, then Jan 3–13 and Jan 16–24. Matchups for the non-CFP
bowls are set after Selection Day. Schedules are subject to change; ESPN's and the
aggregator's lists disagree on one venue (Cure Bowl), not on any date.

In weekend terms, counting Sat–Fri blocks the way the app's Weeks run:

| Block | Dates | Games | CFP |
| --- | --- | --- | --- |
| A | Sat Dec 12 – Fri Dec 18 | 7 | 1 First Round |
| B | Sat Dec 19 – Fri Dec 25 | 14 | 3 First Round |
| C | Sat Dec 26 – Fri Jan 1 | 20 | 4 Quarterfinals |
| D | Sat Jan 2 – Fri Jan 8 | 4 | — |
| E | Sat Jan 9 – Fri Jan 15 | 2 | 2 Semifinals |
| F | Sat Jan 16 – Fri Jan 22 | 0 | — |
| G | Sat Jan 23 – Fri Jan 29 | 1 | Championship |

The First Round straddles blocks A and B, since one game is on the Friday.

## Sources

- CFBD OpenAPI spec v5.34.1: https://api.collegefootballdata.com/api-docs.json
  (`/calendar`, `/games`, `/games/schedule`, `/playoffs/cfp`, `/playoffs/cfp/games`,
  `/playoffs/cfp/participants`, `/lines`, `/plays`, `/live/plays`, `/scoreboard`,
  `/games/media`; schemas `GamePlayoff`, `CfpPlayoff`, `PlayoffMatchup`,
  `PlayoffMatchupSlot`, `PlayoffMatchupSlotSource`, `PlayoffRound`, `PlayoffStatus`)
- CFP, "Management Committee Extends Current Format Through 2026-27 Season" (2026-01-23):
  https://collegefootballplayoff.com/news/2026/1/23/2627-format
- CFP, "Announces Quarterfinal and Semifinal Dates and Bowl Sites for the 2026 and 2027
  Seasons" (2026-02-03): https://collegefootballplayoff.com/news/2026/2/3/2627-2728-bowls
- CFP, "2026-27 CFP Broadcast Schedule Revealed" (2026-06-01):
  https://collegefootballplayoff.com/news/2026/6/1/26-27-broadcast-sked
- CFP, "Future CFP Schedules" (seeding and hosting rules):
  https://collegefootballplayoff.com/sports/2018/8/31/cfp-games-schedule
- ESPN press room, "ESPN unveils 32-game college football Bowl Season slate for 2026-27":
  https://espnpressroom.com/press-release/espn-unveils-32-game-college-football-bowl-season-slate-for-2026-27-season/
- [AGG] fbschedules.com bowl schedule: https://fbschedules.com/college-football-bowl-schedule/
  and its 2026-06-03 release article:
  https://fbschedules.com/college-football-bowl-schedule-for-2026-27-season-released/
