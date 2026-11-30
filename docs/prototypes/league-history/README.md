# Prototype: the League history page and its Records (#607), now "History & Records"

Throwaway. Never merge this branch.

Canvas: https://claude.ai/artifact/DgPmcvmtHQH2bqn4TZMsyo (private, built on the "Saturday Slate Design System" Artifact).

The question: what does the League history page show, and where does it live? Past champions per season (2026 onward), a Records sub-page, how ties and members who left read, and how it reads with one season.

`project/` holds the canvas's own files: the index and three boards (getting there, the page during Week 14, Records). Each board has three phones at 360px, one per direction:

- A · A tile on the Leaderboard: a History tile after Postseason and Season in the strip; Champions and Records as two tabs of plain rows.
- B · The record book: a "Record book" row in the pennant menu (and a link on the champion card); a program page per season with both champions side by side; Records as plaques.
- C · The almanac: a "League history" line on the champion card and a row on You; a season-per-row table; each record shows its top three, ties sharing a place.

The design system's files (`project/ds/`) were copied server-side and are not in git.
