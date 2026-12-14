# PROTOTYPE: neutral-site fields. Never merge this branch.

Question: on the Game sheet's "On the field" card, where should a bowl game show its bowl,
and what should it be called?

- Published page: https://claude.ai/artifact/4jGJgw2U8FW1L5t7TNx3R4 (private)
- `neutral-fields.template.html` is the page source; `__LOGOS__` was replaced with the
  `public/logos/espn/*.png` files (each team's `small` in `src/lib/logos.json`) as data URIs.
- Variants, `?variant=A|B|C`: A painted wordmark at midfield, B midfield disc (centre is the
  slot for a bowl logo; a trophy stands in), C card banner with gold sideline stripes.
- Bowl names come from CFBD `/games` `notes` (not yet read by the app), venues from `venue`,
  the flag from `neutralSite`. The rows are the real 2026 postseason.
- The field copies `src/app/(member)/live/field-card.tsx`; neutral games already get pine turf
  from `fieldFor`.
- Verdict: recorded where the build ticket is filed.
