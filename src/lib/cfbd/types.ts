/**
 * The slice of CollegeFootballData's v2 API that Saturday Slate reads.
 * Field names match the live OpenAPI spec (see docs/research/collegefootballdata-api.md).
 * Numeric ids are the only identity; school names are display text.
 */

export interface CfbdGame {
  id: number;
  season: number;
  week: number;
  seasonType: string;
  /** ISO 8601 kickoff. */
  startDate: string;
  startTimeTBD: boolean;
  completed: boolean;
  neutralSite: boolean;
  conferenceGame: boolean;
  venueId: number | null;
  venue: string | null;
  homeId: number;
  homeTeam: string;
  homeClassification: string | null;
  homeConference: string | null;
  homePoints: number | null;
  awayId: number;
  awayTeam: string;
  awayClassification: string | null;
  awayConference: string | null;
  awayPoints: number | null;
}

export interface CfbdPollRank {
  rank: number | null;
  teamId: number;
  school: string;
  conference: string | null;
}

export interface CfbdPoll {
  poll: string;
  ranks: CfbdPollRank[];
}

export interface CfbdPollWeek {
  season: number;
  seasonType: string;
  week: number;
  polls: CfbdPoll[];
}

export interface CfbdLine {
  provider: string;
  spread: number | null;
  /** e.g. "Texas -1.5", from the favorite's perspective. */
  formattedSpread: string | null;
  overUnder: number | null;
}

export interface CfbdBettingGame {
  id: number;
  /** ISO 8601 kickoff: how a postseason Week keeps only its own games. */
  startDate: string;
  homeTeamId: number;
  awayTeamId: number;
  lines: CfbdLine[];
}

export interface CfbdRecordSplit {
  games: number;
  wins: number;
  losses: number;
  ties: number;
}

/** GET /records: one row per team per season. */
export interface CfbdTeamRecord {
  year: number;
  teamId: number;
  team: string;
  total: CfbdRecordSplit;
}

/** GET /stats/season: one row per team per stat. Keyed by school name; the endpoint carries no team id. */
export interface CfbdTeamStat {
  season: number;
  team: string;
  statName: string;
  statValue: number;
}

/** GET /games/media: one row per game per outlet. */
export interface CfbdGameMedia {
  id: number;
  /** ISO 8601 kickoff, as `startDate` is on `/games`. */
  startTime: string;
  mediaType: string;
  outlet: string;
}

/** GET /metrics/wp/pregame: one row per game. Spread is from the home team's perspective. */
export interface CfbdPregameWinProbability {
  gameId: number;
  spread: number | null;
  homeWinProbability: number;
}

/** GET /venues. */
export interface CfbdVenue {
  id: number;
  name: string;
  city: string | null;
  state: string | null;
  dome: boolean | null;
  /** IANA zone, e.g. "America/Detroit"; null for a few small venues. */
  timezone: string | null;
  latitude: number | null;
  longitude: number | null;
}

/** GET /games/weather: the forecast (or observation) for one game. Paid tier. */
export interface CfbdGameWeather {
  id: number;
  /** ISO 8601 kickoff, as `startDate` is on `/games`. */
  startTime: string;
  gameIndoors: boolean | null;
  /** Degrees Fahrenheit. */
  temperature: number | null;
  /** Inches. */
  precipitation: number | null;
  /** Miles per hour. */
  windSpeed: number | null;
  weatherConditionCode: number | null;
  weatherCondition: string | null;
}

/**
 * The only three words the scoreboard has for a game. There is no postponed or
 * canceled: a game that never starts stays `scheduled`, which is why a
 * commissioner is asked to look at anything still pending hours after kickoff.
 */
export type CfbdScoreboardStatus = "scheduled" | "in_progress" | "completed";

/** One side of a scoreboard game. `name` carries the mascot ("TCU Horned Frogs"), unlike `/games`; join on `id`. */
export interface CfbdScoreboardTeam {
  id: number;
  name: string;
  conference: string | null;
  classification: string | null;
  /** Null before kickoff. */
  points: number | null;
  lineScores: number[] | null;
  winProbability: number | null;
}

/**
 * GET /scoreboard: every game in the current week's window, whatever its
 * state, in one call. Recorded 2026-09-07 the shape carried the Week 1 board,
 * finals from the previous Saturday through that Monday night's game, and none
 * of Week 2 — so the board is the week being played, not a rolling window, and
 * a game can be missing from it either side of its own week.
 */
export interface CfbdScoreboardGame {
  id: number;
  /** ISO 8601 kickoff. */
  startDate: string;
  startTimeTBD: boolean;
  tv: string | null;
  neutralSite: boolean;
  conferenceGame: boolean;
  status: CfbdScoreboardStatus;
  /** The quarter, 5 and up for overtime. Null before kickoff and once final. */
  period: number | null;
  /** "08:42". Null before kickoff and once final. */
  clock: string | null;
  situation: string | null;
  possession: string | null;
  lastPlay: string | null;
  homeTeam: CfbdScoreboardTeam;
  awayTeam: CfbdScoreboardTeam;
}

/**
 * One play in GET /live/plays. `homeScore`/`awayScore` are the score *after*
 * the play, extra point included; `clock` is the game clock after it, "3:05"
 * with no leading zero; `wallClock` is when the play was logged upstream, not
 * when it was snapped, and it moves when the play is revised in place.
 * `yardsToGoal` is the play's start spot, measured from `teamId`, which is the
 * offense on a snap and the kicking team on a kick. See
 * docs/research/cfbd-live-plays.md.
 */
export interface CfbdLivePlay {
  id: string;
  homeScore: number;
  awayScore: number;
  period: number;
  clock: string;
  /** ISO 8601. */
  wallClock: string;
  teamId: number;
  team: string;
  down: number | null;
  distance: number | null;
  yardsToGoal: number | null;
  yardsGained: number | null;
  playTypeId: number;
  playType: string;
  epa: number | null;
  garbageTime: boolean;
  success: boolean;
  rushPass: string;
  downType: string;
  playText: string;
}

/** One drive in GET /live/plays. Its `plays` start with the kickoff or punt that began it. The metadata is loose; never draw from it. */
export interface CfbdLiveDrive {
  id: string;
  offenseId: number;
  offense: string;
  defenseId: number;
  defense: string;
  playCount: number;
  yards: number;
  startPeriod: number | null;
  startClock: string | null;
  startYardsToGoal: number | null;
  endPeriod: number | null;
  endClock: string | null;
  endYardsToGoal: number | null;
  duration: string | null;
  scoringOpportunity: boolean;
  result: string;
  pointsGained: number;
  plays: CfbdLivePlay[];
}

/**
 * GET /live/plays for one game: the whole game so far in one response, every
 * drive with its plays, never incremental. The header's `down`, `distance`
 * and `yardsToGoal` are the end state of the newest play; its `possession` is
 * a team *name*, and the team that ran the newest play, so it is the kicking
 * team after a kick. `teams[]` carries CFBD's advanced metrics, which nothing
 * here reads.
 */
export interface CfbdLiveGame {
  id: number;
  /** Title-case prose: "In Progress", "End of Period", "Halftime", "Final". */
  status: string;
  period: number | null;
  clock: string;
  possession: string;
  /** 1–4; 0 after a timeout, -1 after a touchdown, null once final. */
  down: number | null;
  distance: number | null;
  yardsToGoal: number | null;
  teams: unknown[];
  drives: CfbdLiveDrive[];
}

/**
 * One side of a final game's box score from `/games/teams`. Every `stat` is a
 * preformatted string ("631", "7-12", "28:41"), and a category that came to
 * zero can be missing altogether, so read them by `category`, never by index.
 * See docs/research/cfbd-final-game-stats.md.
 */
export interface CfbdGameTeamStatsSide {
  teamId: number;
  team: string;
  conference: string | null;
  homeAway: "home" | "away";
  points: number | null;
  stats: { category: string; stat: string }[];
}

/** GET /games/teams: one entry per game with stats published so far, both sides in it. */
export interface CfbdGameTeamStats {
  id: number;
  teams: CfbdGameTeamStatsSide[];
}

/** One player's figure in one type of one category. `id` is a string, and negative for the " Team" pseudo-player. */
export interface CfbdAthleteStat {
  id: string;
  name: string;
  stat: string;
}

/**
 * One side of a game's player stats from `/games/players`. No `teamId`: the
 * side is matched by `homeAway`. Every athlete in a category appears in every
 * one of its types ("passing" has "C/ATT", "YDS", "TD", "INT", …).
 */
export interface CfbdGamePlayerStatsSide {
  team: string;
  conference: string | null;
  homeAway: "home" | "away";
  points: number | null;
  categories: { name: string; types: { name: string; athletes: CfbdAthleteStat[] }[] }[];
}

/** GET /games/players: one entry per game with stats published so far. */
export interface CfbdGamePlayerStats {
  id: number;
  teams: CfbdGamePlayerStatsSide[];
}

/** One player on a season's roster, from `/roster`. Only what the Game sheet reads is typed. */
export interface CfbdRosterPlayer {
  /** A string, the same id `/games/players` gives its athletes. */
  id: string;
  firstName: string;
  lastName: string;
  team: string;
  /** Not normalised ("DL", "DE", "EDGE"…), and null or a literal "?" for about one player in twenty. */
  position: string | null;
}

/**
 * One app Week of a season. `week` is the app's Week number, not CFBD's: the
 * live client maps it (`cfbdWeekOf`), so Weeks 15 to 18 read CFBD's postseason.
 */
export interface WeekQuery {
  year: number;
  week: number;
}

/**
 * The seam between Saturday Slate and CollegeFootballData. Production talks
 * HTTP; tests replay recorded responses. One method per endpoint.
 */
export interface CfbdClient {
  /** GET /games for one app Week, FBS classification. */
  games(query: WeekQuery): Promise<CfbdGame[]>;
  /**
   * GET /scoreboard, FBS classification: the week being played, live. The one
   * call the Saturday refresh makes, and the one read nothing caches — the
   * stale gate on `weeks.scoreboard_fetched_at` is its whole bound.
   */
  scoreboard(): Promise<CfbdScoreboardGame[]>;
  /**
   * GET /live/plays for one game. Metered per call, a 304 included, so the
   * stale gate's claim is its one caller: see `ingestResults`.
   */
  livePlays(gameId: number): Promise<CfbdLiveGame>;
  /**
   * GET /games/teams for one app Week, FBS classification: every
   * final game's team box score in one call, `[]` until any is published.
   * Metered, and never cached: the stats gate's claim is its bound, and a
   * cached `[]` would outlast the retry. See `refreshStatsIfStale`.
   */
  gameTeamStats(query: WeekQuery): Promise<CfbdGameTeamStats[]>;
  /** GET /games/players for one app Week, FBS classification: ~2.5 MB for a whole week. Never cached, as above. */
  gamePlayerStats(query: WeekQuery): Promise<CfbdGamePlayerStats[]>;
  /** GET /roster for a season, every team: ~9 MB, fetched once a season and kept in Neon. */
  roster(year: number): Promise<CfbdRosterPlayer[]>;
  /** GET /rankings for a season: every poll week published so far. */
  rankings(year: number): Promise<CfbdPollWeek[]>;
  /** GET /lines for one app Week. */
  lines(query: WeekQuery): Promise<CfbdBettingGame[]>;
  /** GET /games for the whole regular season, FBS classification: the source of points for and against. */
  seasonGames(year: number): Promise<CfbdGame[]>;
  /** GET /records for a season. */
  records(year: number): Promise<CfbdTeamRecord[]>;
  /** GET /stats/season for a season. */
  teamStats(year: number): Promise<CfbdTeamStat[]>;
  /** GET /games/media for one app Week. */
  media(query: WeekQuery): Promise<CfbdGameMedia[]>;
  /** GET /metrics/wp/pregame for one app Week. */
  pregameWinProbability(query: WeekQuery): Promise<CfbdPregameWinProbability[]>;
  /** GET /venues: every venue the API knows. */
  venues(): Promise<CfbdVenue[]>;
  /** GET /games/weather for one app Week. */
  weather(query: WeekQuery): Promise<CfbdGameWeather[]>;
}
