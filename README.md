# Saturday Slate

A college football pick'em for groups of friends and family, live at
[slate.midfield-mafia.com](https://slate.midfield-mafia.com). Each week the commissioners
post one slate of about ten games. Members pick straight-up winners on their phones, one
game at a time, until the Deadline at the first kickoff. Then everyone's picks are revealed,
the games play out live, and the app grades every pick from real scores and keeps a season
leaderboard for each group.

<p align="center">
  <img src="docs/readme/picks.png" width="200" alt="Picking a game: Auburn at Arkansas, with the spread, each side's season stats and win probability above one tap per team">
  <img src="docs/readme/live-board.png" width="200" alt="The Live Board during Week 7, with Liberty leading Coastal Carolina in the second quarter">
  <img src="docs/readme/game-sheet.png" width="200" alt="A game's sheet: the field, the down and distance, and who picked each side">
  <img src="docs/readme/leaderboard.png" width="200" alt="A group's Week 7 leaderboard">
</p>

<p align="center"><sub>Screenshots from the fake group the test database seeds; no real members appear.</sub></p>

- **Picks**: one game per screen, saved on tap with no submit step. Each week a member also
  picks a Lock of the Week, which counts double, and a Tiebreaker Guess.
- **Live Board**: after the Deadline, every game on the slate with its score, the ball on the
  field, and who in the group picked which side.
- **Leaderboard**: the week and the season for each group, with ties broken by the
  Tiebreaker Guess.
- **Groups**: anyone can start one and share its Join Link. A member signs in with a
  permanent Magic Link, with no password, and picks a Pennant to stand for them. Each group
  has its own chat.
- **Console**: commissioners build the slate from CollegeFootballData, publish it, and
  correct picks and results; organizers run their own group.

It is a web app built for phones, installable to the home screen, with push reminders before
the Deadline.

## For contributors

- Domain terms: [`GLOSSARY.md`](GLOSSARY.md)
- Roadmap and tickets: [issue #1](https://github.com/MidfieldMafia/cfb-pickem/issues/1)
- Research and decisions: [`docs/research/`](docs/research/), [`docs/adr/`](docs/adr/)
- What changed: [`CHANGELOG.md`](CHANGELOG.md)
- Agent instructions: [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md)

## Stack

Next.js 16 (App Router, TypeScript, Tailwind, shadcn/ui) on Vercel Hobby. Postgres on Neon
through Drizzle. Vitest for tests. Game data from [CollegeFootballData](https://collegefootballdata.com).

Next.js 16 differs from older versions (`proxy.ts` instead of `middleware.ts`, async
`cookies()`/`params`, new caching model). Read `node_modules/next/dist/docs/` before writing
route or cache code, per [`AGENTS.md`](AGENTS.md).

## Local setup

Requires Node 20.9 or newer and npm. You need access to the `cfb-pickem` Vercel project.

```bash
npm install
npx vercel login                 # once; use your GitHub account
npx vercel link                  # once; pick the cfb-pickem project
npx vercel env pull .env.local   # Development env vars, including DATABASE_URL
npm run migrate                  # apply committed migrations to the Development database
npm run seed                     # 2026 season + commissioners; prints their Magic Links
npm run dev                      # http://localhost:3000
```

`.env.local` is gitignored. Re-run `vercel env pull` whenever a variable changes in Vercel.
Never commit secrets; they live only in Vercel.

## Environment variables

Managed in Vercel (Production, Preview, Development). Pull them locally with `vercel env pull`.

| Variable | Source | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Neon integration (Production, Preview); set by hand for Development | Pooled connection for request-time queries (`drizzle-orm/neon-http`) |
| `DATABASE_URL_UNPOOLED` | Neon integration (Production, Preview); set by hand for Development | Direct connection for migrations |
| `CFBD_API_KEY` | CollegeFootballData account | Game schedules and scores |
| `CRON_SECRET` | Generated | Bearer token required by scheduled route handlers. QStash holds a copy for the live heartbeat; re-run `scripts/qstash-schedules.mts` after rotating it (`docs/agents/heartbeat.md`) |
| `NEXT_PUBLIC_APP_URL` | Set by hand | Absolute URL used in magic links and texts. Production: `https://slate.midfield-mafia.com`. Development: `http://localhost:3000`. Unset in Preview; code should fall back to `https://${VERCEL_URL}` |
| `PINGRAM_API_KEY` | Pingram dashboard | Sends text messages (free tier, 100 SMS a month) |
| `PINGRAM_WEBHOOK_SECRET` | Pingram dashboard, Webhooks | Verifies the Events Webhook at `/api/pingram/events`, which records a member's STOP and START. Production only; unset, every delivery is refused |
| `FEEDBACK_READ_KEY` | Generated | Bearer token the Feedback routine reads Feedback with, at `/api/feedback`, `/api/feedback/<id>` and `/api/feedback/<id>/screenshot`. Read-only, with no member names or ids. Production only; unset, every one answers 404 |
| `FEEDBACK_ROUTINE_FIRE_URL` | claude.ai, the Feedback routine's API trigger | Fire URL the app posts `Feedback #<id>` to once a member's Feedback is saved. Secret, Production only; unset, nothing fires. Never retried: a lost fire waits for the routine's sweep |
| `FEEDBACK_ROUTINE_TOKEN` | claude.ai, the Feedback routine's API trigger | Bearer token for that Fire URL; it can only start that routine. Secret, Production only; Regenerate revokes the old one |

## Database and migrations

Schema lives in Drizzle TypeScript files. Migrations are generated locally, committed, and
applied at deploy time. Never use `drizzle-kit push` against a shared database.

```bash
npx drizzle-kit generate   # after editing the schema: writes SQL to drizzle/
git add drizzle/           # commit the SQL with the schema change
```

The `build` script runs `drizzle-kit migrate` against `DATABASE_URL_UNPOOLED` before
`next build`, so every deployment corresponds to an already-migrated database. Because the
Neon integration creates a database branch per Preview deployment, each preview migrates its
own branch and production data is never touched by a PR. Locally, run `npm run migrate`
once after pulling schema changes.

Neon branches: `main` is production. Vercel creates `preview/<git-branch>` per Preview
deployment and injects that branch's connection string into the deployment only. The
`development` branch backs the Vercel Development environment, so `.env.local`, `npm run
migrate`, and `npm run seed` never touch production. Its two connection strings are set by
hand in Vercel (Development only) because the integration serves only Production and Preview.

`npm run migrate` is the same command with the config's `.env.local` fallback, for local use.

## Building a week's slate

Commissioners build each week at `/console/slate`. The page reads that week's FBS games,
the latest AP poll, and sportsbook spreads from CollegeFootballData (three calls, cached
in process for ten minutes; "Refresh from feed" bypasses the cache and re-reads kickoffs
for games already on the slate). Filter to ranked or SEC games, add about ten, flag one
as the Tiebreaker Game. The Deadline floats at the earliest kickoff until publish and can
only be moved earlier. Publishing freezes the Deadline and shows the slate to members at
`/week`; after that a game can only be voided, with a note, never removed. Kickoff times
render in each viewer's own time zone.

Adding a game also snapshots its pick-screen detail into `games.detail`, in the `GameDetail`
shape from `src/lib/scoring/types.ts`: venue and city, TV outlet, the line, pregame win
probability, the forecast, and each team's rank, record, and per-game points and yards. The
CollegeFootballData sources are `/records`, `/stats/season`, the season's `/games` (points;
the stats feed has none), `/games/media`, `/metrics/wp/pregame`, `/venues`, and
`/games/weather` (temperature, wind, sky; included in the $1 tier). The chance of rain comes
from [Open-Meteo](https://open-meteo.com), free and keyless, one call per week for every
venue at its kickoff hour; kickoffs past its sixteen-day horizon get no figure. "Refresh from
feed" re-reads all of it, published or not, so the forecast can move during the week.
Members never trigger a feed call: every screen reads the snapshot.

The CollegeFootballData client lives in `src/lib/cfbd/` and the Open-Meteo client in
`src/lib/weather/`. Tests never call the real APIs: they replay the recorded Week 2 2026
responses in each module's `fixtures/` folder (the season-wide responses are trimmed to the
teams and venues in that week's games).

## Making picks

Members pick at `/picks`, one game per screen: tapping a team saves the Pick at once (there is
no submit step) and moves to the next game; the strip on top jumps anywhere, and the flow opens
at the first unpicked game. `/picks/review` lists every pick, opens the Lock of the Week drawer,
takes the Tiebreaker Guess, and counts down to the Deadline from the server clock. `/week` shows
the slate with a running count and the door into both.

The server seam is `src/lib/picks/`: `savePick`, `setLock`, `setTiebreakerGuess`, `pickSheet`
(the member's own sheet), and `weekPicks` (everyone's picks, refused for everyone until the
Deadline). Every change is checked against the server clock, so at or after the Deadline the
route handlers under `/api/week/` answer `423 Locked` and the screens flip to their locked state.
Picks are stored per member per game; unpicked games have no row.

## Seeding and signing in

There are no passwords. Each member has a permanent Magic Link (`/m/<token>`); opening it sets
a year-long httpOnly session cookie and lands on the welcome page the first time, the current
week after that. Commissioners add members and copy, regenerate, or deactivate links at
`/console/members`. Regenerating or deactivating signs that member out everywhere.

Seed the 2026 season and the two commissioners, and print their Magic Links:

```bash
npm run seed                                                       # Development database (.env.local)
npx vercel env pull --environment=production .env.production.local # once, for production
npx tsx --env-file=.env.production.local scripts/seed.ts           # production database
```

The seed is idempotent: re-running prints the existing links. `SEED_JONAH_PHONE` and
`SEED_ALEX_PHONE` set phone numbers on first creation.

## Deploying

Production is [slate.midfield-mafia.com](https://slate.midfield-mafia.com). The domain is
registered at GoDaddy; an A record for `slate` points at Vercel (`76.76.21.21`) and the apex is
left free for other Midfield Mafia projects. The `cfb-pickem-eight.vercel.app` URL keeps working
as an alias.

Pushing to `main` deploys to production. Every other branch and PR gets a Preview deployment
with its own Neon branch. Vercel Hobby deploys commits from any repo collaborator because the
repo is public; if Vercel comments on a PR asking for authorization, a team owner clicks it once.

Neon Free suspends its compute after 5 idle minutes, so the first request after a quiet spell
takes a few hundred milliseconds longer.

## Provisioning from scratch

[`scripts/provision-infra.sh`](scripts/provision-infra.sh) walks the commissioner through
creating the Vercel project, attaching Neon, setting the secrets, and creating the Pingram account. It is
idempotent and safe to re-run.
