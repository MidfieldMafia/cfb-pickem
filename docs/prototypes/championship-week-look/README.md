# Prototype: the Championship Week Look, game titles and the Postseason board (#606)

Throwaway. Never merge this branch.

Canvas: https://claude.ai/artifact/E8xRRA7B9CA28AYF26jx7h (private, built on the "Saturday Slate Design System" Artifact).

The question: what does Week 14 look like on a phone? The Look on every screen, the conference championship titles on Picks and the game sheet, the Leaderboard opening on the Postseason board with Season one tap away, and the champion card's ✕.

`project/` holds the canvas's own files: the index and five boards (Picks, game sheet, Postseason board, Season board, launch screen). Each board has four phones at 360px: Baseline (the filed builds #610/#611, no Look), then directions A, B and C.

- A · Rivalry's clothes: the shipped rust band reads CHAMPIONSHIP WEEK; a short title ("SEC Championship") in the shipped RivalryTitle slot. Smallest build.
- B · The pine band: a pine band with a trophy; titles as rust caps labels, so the Picks card does not grow; the Postseason tile outlined in rust when not selected.
- C · The program: a paper band between rust double rules; the official title verbatim in Chivo (long sponsor names wrap); a hairline between the board tiles and the Week tiles.

The champion card's ✕ is the same in A, B and C: a 44px button in the card's top-right corner.

The design system's files (`project/ds/`) and the six school logos were copied server-side and are not in git.
