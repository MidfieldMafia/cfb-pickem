# Prototype: a member's stats profile (#617)

Throwaway. Never merge this branch.

Canvas: https://claude.ai/artifact/4hKVHwinHLjFYqrB3ZjU9V (private, built on the "Saturday Slate Design System" Artifact).

The question: what a member's stats profile shows and how it looks; how per-group figures read across several groups; whether a group the member left shows; where the profile lives; what tapping a Leaderboard row does.

`project/` holds the canvas's own files. Main has six phones at 360px: three directions, each drawn for someone else's profile (Dee, opened from the Leaderboard) and your own (Sam, with a group he left):

- A · The page: the member's own numbers (points, Picks W–L and win %, Lock record, best Week, average Tiebreaker Guess miss, Played Weeks) in one "Every Pick" block, since one Pick counts in every group; then a row per group with its place, Weekly Wins and a Champion chip.
- B · The trophy case: titles first in the champion card's double rules; Weekly Wins summed across groups beside win % and Locks; a By group table last.
- C · The sheet: a bottom sheet over the Leaderboard, led by Week-by-Week Weekly Score bars, rust where it was a Weekly Win in that group.

Ways has the ways in: every Leaderboard row becomes a link, and You gets a "Your stats" row under the name.

The design system's files (`project/ds/`) were copied server-side and are not in git.
