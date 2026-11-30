# Week 14 (2026): the conference championship games and their titles

Research for [#603](https://github.com/MidfieldMafia/cfb-pickem/issues/603) (map #602).
Researched 2026-11-29, the day after the regular season ended. All ten FBS pairings are
already set.

Each claim carries one label:

- **[CFBD]**: a read-only call made for this ticket with the project's key,
  `GET /games?year=2026&classification=fbs&seasonType=…&week=…`, on 2026-11-29.
- **[CONF]**: the conference's own site.
- **[SCHOOL]**: a participating school's athletics site.
- **[EXTERNAL]**: secondary media, used only to find a primary page or to note a
  disagreement.

## Summary

- **All ten FBS championship games are CFBD `week: 14`, `seasonType: "regular"`.** A
  regular-season week-14 fetch returns exactly these ten games and nothing else; the
  postseason has no 2026 games yet. So the app's normal week-14 slate fetch already sees
  them. Each has `notes` set to "<Conference> Championship". [CFBD]
- **Five are on Friday, Dec. 4**: C-USA (6:00 p.m. ET), Sun Belt (7:00), Big 12 (8:00),
  Pac-12 (8:00) and Mountain West (9:00). The earliest Friday kickoff is **6:00 p.m. ET**,
  so a slate with any Friday game pulls the Deadline to Friday. [CFBD] [CONF]
- **Five are on Saturday, Dec. 5**: ACC and MAC at noon ET, SEC at 4:00, American and
  Big Ten at 8:00. [CFBD] [CONF]
- **The Big Ten, Big 12, SEC and ACC games are the last of their kind.** Each conference
  bills its 2026 game as the final one, ahead of the 24-team Playoff. [CONF]
- **Army–Navy is CFBD game `401862844`, `week: 15`, `seasonType: "regular"`**, Sat.
  Dec. 12, 3:00 p.m. ET, MetLife Stadium, neutral site, Army listed at home, `notes` null.
  It is the only FBS game in regular week 15. Both teams are listed in the American
  Athletic conference, and `conferenceGame` is true. [CFBD]

## The ten games

Times are ET, converted from CFBD's UTC `startDate`. None has `startTimeTBD`.

| CFBD id | Day | Kickoff | Away @ Home (CFBD) | Venue | Official title | TV |
|---|---|---|---|---|---|---|
| 401869535 | **Fri 12/4** | 6:00 pm | Jacksonville State @ Liberty | Williams Stadium, Lynchburg, Va. | Conference USA Football Championship | CBSSN |
| 401869546 | **Fri 12/4** | 7:00 pm | Louisiana Tech @ Georgia Southern | Allen E. Paulson Stadium, Statesboro, Ga. | Credit Union 1 Sun Belt Football Championship presented by Visit Pensacola | ESPN |
| 401869533 | **Fri 12/4** | 8:00 pm | Texas Tech @ Utah (neutral) | AT&T Stadium, Arlington, Texas | Edward Jones Big 12 Football Championship | ABC |
| 401869542 | **Fri 12/4** | 8:00 pm | San Diego State @ Boise State | Albertsons Stadium, Boise, Idaho | Pac-12 Championship Game | CBS / Paramount+ |
| 401874049 | **Fri 12/4** | 9:00 pm | North Dakota State @ New Mexico | University Stadium, Albuquerque, N.M. | (2026) MW Football Championship | FOX |
| 401858318 | Sat 12/5 | 12:00 pm | Wake Forest @ Miami (neutral) | Bank of America Stadium, Charlotte, N.C. | ACC Football Championship Game | ABC |
| 401869536 | Sat 12/5 | 12:00 pm | Toledo @ Buffalo (neutral) | Ford Field, Detroit | Mid-American Conference Football Championship Game | ESPN |
| 401869545 | Sat 12/5 | 4:00 pm | Texas @ Georgia (neutral) | Mercedes-Benz Stadium, Atlanta | SEC Football Championship Game | ABC |
| 401869532 | Sat 12/5 | 8:00 pm | North Texas @ UTSA | Alamodome, San Antonio | LLH Healthcare American Football Championship Game | ABC |
| 401869534 | Sat 12/5 | 8:00 pm | Indiana @ UCLA (neutral) | Lucas Oil Stadium, Indianapolis | Discover Big Ten Football Championship Game | FOX |

Ids, days, kickoffs, home/away and venues: [CFBD]. Titles and TV: the conference sources
below. Every team is `fbs` in CFBD, North Dakota State included (its first FBS season, in
the Mountain West). [CFBD]

## Each game, with its sources

### Conference USA — Fri 12/4, 6:00 p.m. ET
Liberty (8-0 CUSA, 11-1) hosts Jax State (7-1, 9-3). Conference page titles it "2026
Conference USA Football Championship", 5 p.m. CT / 6 p.m. ET, CBS Sports Network. [CONF]
<https://conferenceusa.com/sports/2026/10/19/fbchamp2026.aspx?path=football>; host clinched
in <https://libertyflames.com/news/2026/11/28/football-no-21-liberty-to-host-cusa-championship-game-after-missouri-state-win>. [SCHOOL]
CFBD's 23:00Z agrees with 6 p.m. ET. fbschedules.com lists 7 p.m.; that is wrong. [EXTERNAL]
CFBD spells the visitor "Jacksonville State"; the conference writes "Jax State".

### Sun Belt — Fri 12/4, 7:00 p.m. ET
West champion Louisiana Tech at East champion Georgia Southern, a rematch of Georgia
Southern's 41-3 win on Nov. 28. Full title: "Credit Union 1 Sun Belt Football
Championship presented by Visit Pensacola", ESPN. [CONF]
<https://sunbeltsports.org/news/2026/11/29/georgia-southern-punches-ticket-to-championship-game-clinches-hosting-rights-in-sun-belt-football-week-13-play.aspx>

### Big 12 — Fri 12/4, 8:00 p.m. ET
No. 2 Utah (8-0 Big 12) vs. No. 11 Texas Tech, 7 p.m. CT, ABC. "Edward Jones Big 12
Football Championship"; the 25th and final edition. [CONF]
<https://big12sports.com/news/2026/11/27/football-texas-tech-secures-berth-in-edward-jones-big-12-championship-will-face-utah.aspx>,
<https://big12sports.com/news/2026/11/9/2026-edward-jones-big-12-football-championship-to-mark-final-chapter-of-marquee-conference-event.aspx>

### Pac-12 — Fri 12/4, 8:00 p.m. ET
San Diego State at Boise State, 5 p.m. PT, CBS and Paramount+. "Pac-12 Championship
Game". It is the rebuilt Pac-12's first. [CONF]
<https://pac-12.com/news/2026/11/22/matchups-for-pac-12-flex-week-and-football-championship-game-are-set.aspx>,
<https://goaztecs.com/news/2026/11/21/sdsu-football-clinches-spot-in-pac-12-championship-game-becomes-bowl-eligible-with-win-at-no-1515-boise-state> [SCHOOL]

### Mountain West — Fri 12/4, 9:00 p.m. ET
New Mexico (10-2, 7-1 MW) hosts North Dakota State (10-2, 6-2), 7 p.m. MT, FOX. The
conference calls it the "2026 MW Football Championship". [CONF]
<https://themw.com/news/2026/11/29/new-mexico-to-host-north-dakota-state-in-2026-mw-football-championship.aspx>
CFBD's 02:00Z agrees with 9 p.m. ET. NDSU's game center lists 8 p.m., and fbschedules.com
gives both 8 and 9. [SCHOOL] [EXTERNAL]

### ACC — Sat 12/5, 12:00 p.m. ET
Miami vs. Wake Forest, a Week 3 rematch. "2026 ACC Football Championship Game", noon
ET, ABC, Bank of America Stadium. No sponsor is named. [CONF]
<https://theacc.com/news/2026/1/26/2026-acc-football-championship-game-to-kick-off-at-noon-et-on-abc.aspx>
I found no theacc.com page naming the two teams; the pairing rests on [CFBD], and
media agrees. [EXTERNAL]

### MAC — Sat 12/5, 12:00 p.m. ET
Toledo (10-2, 7-1) vs. Buffalo, noon ET, ESPN, Ford Field. "2026 Mid-American
Conference Football Championship Game", with no sponsor named. [CONF]
<https://getsomemaction.com/news/2026/11/27/football-toledo-clinches-mac-championship-game-berth-with-walk-off-34-31-victory-over-ohio.aspx>

### SEC — Sat 12/5, 4:00 p.m. ET
Georgia vs. Texas, a rematch of the 2024 title game. The SEC bills it as "the 35th and
final SEC Football Championship Game". [CONF]
<https://www.secsports.com/news/2026/11/georgia-texas-set-for-rematch-in-35th-and-final-sec-football-championship-game>
The SEC release names no sponsor; the Dr Pepper title sponsorship of past years is
**unconfirmed for 2026**. Kickoff and ABC are from NCAA.com's 2026-11-29 page and
agree with [CFBD]. [EXTERNAL]

### American — Sat 12/5, 8:00 p.m. ET
UTSA (10-2, 7-1) hosts North Texas (8-4, 6-2), 8 p.m. ET / 7 p.m. CT, ABC. The body text
says "LLH Healthcare American Football Championship Game"; the headline says "…American
Conference Championship Game". [CONF]
<https://theamerican.org/news/2026/11/29/football-unt-clinches-spot-in-llh-healthcare-american-conference-championship-game.aspx>,
<https://theamerican.org/news/2026/11/28/football-utsa-to-host-llh-healthcare-american-conference-championship.aspx>

### Big Ten — Sat 12/5, 8:00 p.m. ET
No. 1 Indiana vs. No. 2 UCLA, FOX. "16th and final Discover Big Ten Football Championship
Game"; the winner gets the **Amos Alonzo Stagg Championship Trophy**. [CONF]
<https://bigten.org/news/2026/11/29/indiana-and-ucla-to-meet-in-16th-and-final-discover-big-ten-football-championship-game.aspx>
The release gives no kickoff. 8 p.m. ET is CFBD's 01:00Z on Dec. 6 [CFBD], and Indiana
Sports Corp says the same. [EXTERNAL]
**CFBD lists UCLA at home** although Indiana is the No. 1 seed. The data file matches a
game by its two schools, whichever is at home, so this does not matter to it.

## The draft data file

`src/data/championships.json`, on this branch. It has the shape of
`src/data/rivalries.json`: `home` and `away` as CFBD spells them (each pair checked
against the week-14 response), a name, and a `trophy` or null. The name key is `title`,
not `rivalry`. Whoever builds the lookup decides whether to reuse `rivalryOf`'s
`pairKey` map or to merge the two files.

The titles are as the conference writes them, with these trims for a one-line label:

- Sun Belt: "presented by Visit Pensacola" dropped; the title sponsor stays.
- Mountain West: "MW" written out as "Mountain West".
- MAC: "Mid-American Conference" shortened to "MAC", which is how the conference
  styles itself.
- The leading "2026", "16th and final" and "35th and final" dropped.

Only the Big Ten names a trophy on its own release. Every other conference awards a
trophy too, but none names it in the sources above, so those are `null`.

## Open

- SEC sponsor wording for 2026 (Dr Pepper or none).
- An ACC release naming the two teams (CFBD and media agree on Miami–Wake Forest).
