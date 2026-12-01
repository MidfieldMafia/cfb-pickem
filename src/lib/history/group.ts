/**
 * Which group's History & Records a request asks for (#618). The page shows
 * one group's, named by `?group=` so a link can open any of a member's groups,
 * else the group they are looking at. Pure over the member's own groups, so
 * the refusal is tested without a request.
 */

/**
 * The group to show: `requested` when it names one of `groups`, the
 * `current` one when nothing is requested, and null when it names anything
 * else, a group the member is not in or no group at all, which the page
 * refuses rather than quietly showing another.
 */
export function historyGroup<G extends { id: number }>(
  choice: { current: G; groups: readonly G[] },
  requested: string | string[] | undefined,
): G | null {
  if (requested === undefined) return choice.current;
  if (typeof requested !== "string" || !/^\d+$/.test(requested)) return null;
  return choice.groups.find((group) => group.id === Number(requested)) ?? null;
}

/** A History & Records path, carrying the group it was asked for so the next page shows the same one. */
export function historyHref(path: "/history" | "/history/past" | "/history/records", groupId: number | null): string {
  return groupId === null ? path : `${path}?group=${groupId}`;
}
