# Saturday Slate

A private college football pick'em for groups of friends and family. Each week the commissioners post one slate of games that every group plays, members pick straight-up winners on their phones, and the app grades picks from real scores and keeps a season leaderboard for each group.

## Language

### People

**Member**:
A person who plays. A member belongs to one or more groups, and has one Magic Link, one name, one pennant, and one set of picks across all of them.
_Avoid_: User, player, account, participant

**Group**:
A set of members who compete against each other. A group's screens show only its own members, and it has its own Leaderboard; every group plays the same Slate. Anyone can start one.
_Avoid_: League, pool, sub-group

**Organizer**:
A member who runs one group: adds, removes, and reminds its members, promotes members to organizer, and shares its Join Link. An organizer never sees anyone's picks before the Reveal and never touches the Slate or results.
_Avoid_: Admin, owner, group commissioner

**Commissioner**:
A person with power over the whole app: builds the Slate, manages members and groups, corrects picks and results, and holds every Organizer power in every group. A commissioner plays only in the groups they are a member of. Jonah and Alex.
_Avoid_: Admin, owner

**Magic Link**:
A member's permanent personal URL containing a secret token. Opening it signs that member in on that device, in every group they belong to. A commissioner can regenerate it, and so can the organizer of the member's only group; regenerating invalidates the old one.
_Avoid_: Invite link, login link, activation link

**Join Link**:
A group's shareable URL. Opening it adds the person to that group, setting them up first if they are new. An organizer can reset it, which stops the old one working.
_Avoid_: Invite link, group code

**Pennant**:
The mark a member chooses to stand for them on every screen. It is one of fifteen preset flags, their own flag, their team's logo, or their own photo. An own flag is one the member makes on the welcome page from a flag color, a pattern, a pattern color, a pole and a background; it is kept only while it is their Pennant, so choosing anything else forgets it. Two members may share a flag or a logo; a photo is theirs alone, and a commissioner can clear it, which leaves the member's initial until they pick again.
_Avoid_: Avatar, icon

### Time

**Season**:
One college football year, e.g. 2026. Holds weeks and the season leaderboard. Only one season is active at a time. Starting the next season carries over the Rules and deletes every Group's Chat from the last.

**Week**:
One round of the game inside a season, numbered in order from Week 1. Through Championship Week a Week matches the CollegeFootballData week of the same number; after it, each Postseason Week covers a stretch of dates on the bowl and Playoff calendar, one College Football Playoff round at a time, and only its Games are tied to the data feed. Carries a slate, a deadline, and a weekly result.

**Deadline**:
The instant the week's picks lock. Defaults to the earliest kickoff on the slate; a commissioner may move it earlier, never later. Enforced on the server clock.
_Avoid_: Lock time, cutoff, close

**Reveal**:
The state after the deadline when every member's picks are visible to the rest of their group.

**Postseason**:
The Weeks after the last regular-season Week, from Championship Week through the national championship: conference championships, bowls and the College Football Playoff. Each is an ordinary Week with its own Slate; there is no bracket. Its points start from zero on their own Leaderboard, leading to the Postseason Champion.
_Avoid_: Playoffs, bowl season (each names only part of it)

**Championship Week**:
The Week of the conference championship games (Week 14 in 2026), and the first Week of the Postseason, even though the data feed files it as regular season.
_Avoid_: Week 14 (in copy), conference week

### The game

**Slate**:
The set of about ten games the commissioners choose for a week, played by every group. Published as a whole; members see nothing until it is published.
_Avoid_: Schedule, card, board

**Game**:
One matchup on a slate, backed by a CollegeFootballData game and its live score. A Game is Scheduled, Due (past kickoff with no word from the data feed), In progress, Final or Void.
_Avoid_: Match, matchup, fixture

**Tiebreaker Game**:
The one slate game the commissioners flag for the week's tiebreaker.

**Pick**:
A member's choice of the winning team in one game. Saved the moment it is tapped; there is no submit step. One pick counts in every group the member belongs to.
_Avoid_: Prediction, bet, entry, selection

**Lock of the Week**:
The one pick per week a member marks for double points. Optional; at most one per member per week. A Lock on a game that is later voided becomes a Dropped Lock.
_Avoid_: Lock, confidence pick, best bet

**Tiebreaker Guess**:
A member's predicted combined final score of the Tiebreaker Game for the week.

**Void**:
A game that will not count for anyone because it was canceled or postponed after the slate was published. A void game scores zero for everyone and drops any Lock placed on it.

**Dropped Lock**:
A Lock of the Week sitting on a Void game. It stops counting, but it is not destroyed: the member keeps it, the screens tell them why, and restoring the game restores the Lock. Before the Deadline a member may move a dropped Lock to another game; after it, they cannot, and the week goes on without one.
_Avoid_: Lost lock, cleared lock

**Result Override**:
A commissioner's manual correction of a game's final score or void status, taking precedence over the data feed.

### Scoring

**Rules**:
The scoring parameters for a season: points per correct pick, Lock multiplier, and tiebreak order. Rules are inputs to scoring, never baked into stored totals.

**Played Week**:
A week that counts for a member in a group: its Deadline fell while they were in the group, and they made at least one pick. A week that is not played touches nothing — no points, no average, no tiebreak.
_Avoid_: Week participated, week entered

**Weekly Score**:
A member's points for one week, computed from picks, results, and rules on every read; never stored.

**Weekly Win**:
Having the highest Weekly Score in a group for a week. Ties break by Tiebreaker Guess closeness, then are shared.

**Leaderboard**:
A group's standings over one stretch of the Season: the Season board covers the regular season (through Week 13 in 2026), and the Postseason board covers the Postseason, from zero. Each shows total points, win percentage (correct over graded picks; a Void is neither), weekly wins, and average Tiebreaker Guess miss across Played Weeks actually guessed, ordered by the season tiebreak rules. Each lists every member of the group, at zero until they play, plus anyone who has left but has Picks in that stretch. The miss average is display-only, reads lower-is-better, and does not itself decide a tie — the season tiebreak's own closeness figure is a sum over completed Played Weeks, not this average, and the two can rank members differently.
_Avoid_: Standings, rankings, table

**Regular Season Champion**:
The member first on a group's Leaderboard once the last regular-season Week (Week 13 in 2026) is settled, ties broken by the season tiebreak rules; members still level after every tiebreak are co-champions. Only a member still in the group can hold it. Computed on every read, never stored. The Season board stops at that Week, so later points never move it; the Postseason is a fresh race with its own champion.
_Avoid_: Season champion, winner

**Postseason Champion**:
The member first on a group's Postseason board once the last Postseason Week is settled, ties broken by the season tiebreak rules; members still level after every tiebreak are co-champions. Only a member still in the group can hold it.
_Avoid_: National champion, season champion

**Still alive**:
A member who can still finish first on a board before its last Week kicks off (Week 13 for the Season board, the national championship's Week for the Postseason board): their points on that board plus the last Week's max possible Weekly Score reach the points of the leader still in the group. Everyone tied for first is alive, and the mark does not predict tiebreakers. Shown as a rust "Still alive" line under the name on the Leaderboard, or "Clinched the title" when one member is left; hidden when more than half the group is alive. Members who have left the group are never marked.
_Avoid_: In the hunt, in contention

**History & Records**:
A group's page of its past champions and its Records: the season being played in a featured box, its Regular Season and Postseason Champions (TBD until crowned), and every finished season under Past champions. Only seasons played in the app, 2026 on.
_Avoid_: League history, Hall of fame

### The app

**Theme**:
The app has one, light. There is no dark mode: the `dark:` classes in the design system's shadcn-derived components never fire, because nothing sets a dark theme. A ticket that asks for "light and dark" is built and checked in light.
_Avoid_: Dark mode, color scheme

**Week Look**:
The visual dressing the whole app wears for one Week, such as Rivalry Week or the postseason. Every screen wears it together, and it comes and goes with the Week, never by a member's choice. It sits on top of the Theme, not in place of it.
_Avoid_: Theme, skin

**Live Board**:
The Saturday view of the slate with live scores and the picks of every member of a group, colored by whether they are currently winning.
_Avoid_: Scoreboard, dashboard

**Reminder**:
The message sent before the Deadline to a member whose picks, Lock or Tiebreaker Guess are unfinished, delivered by push and never by text: once a day before the Deadline, and again an hour before to whoever is still unfinished. It is one row under Notifications in Settings, and it starts on for every member; it reaches only the phones where they turned Notifications on.
_Avoid_: Notification, nudge, alert

**Notifications**:
The Settings card that decides what the app pushes to a member. Its header switch is per phone: on means this phone takes pushes, and turning it off forgets this phone only; the push service saying a phone is gone forgets it too. Each row below is one kind of push, on or off for the member on every phone (Chat picks All messages, @mentions or Off), and changes no phone. A Chat push skips a member who read the thread in the last 15 seconds, and under All messages only the first message since they last read it pushes. The Weekly Win push goes to each group once its Week is settled, from the 16:00 UTC daily job, and never again for that Week. Close games pushes once per Game, to every member with it on whatever their group, the first time a slate Game is in the 4th quarter with 2:00 or less left and the team down 8 or less has the ball. New Feedback, a row only commissioners see, pushes each Feedback once to every commissioner with it on but its sender.
_Avoid_: Alerts, push settings

**Feedback**:
A Member's bug report or idea, sent from the app to the Commissioners: either a Bug or an Idea, in the member's words, with an optional screenshot. Only commissioners read it, and the member hears nothing back beyond the thanks on sending.
_Avoid_: Ticket, request, issue

**Tour**:
A short sequence of Stops that shows a member where things are in the app. It runs over the screen, and once the member finishes, skips or closes it, it never shows to them again. The app has one, the Welcome Tour.
_Avoid_: Tutorial, walkthrough, coach marks, onboarding

**Stop**:
One step of a Tour: the screen dims, one thing is spotlighted, and a card beside it says what it is in a sentence, with Back, Next and Skip.
_Avoid_: Step, tip, coach mark

**Welcome Tour**:
The Tour a new member gets once, on their first landing after setup: the four tabs, the Pennant menu and How to play. Members who joined before it existed never get it.
_Avoid_: Onboarding tour, intro
