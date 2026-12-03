/**
 * Share your win (#592), on the champion's own celebration sheet: the text, and
 * the Web Share call behind the button. The text carries the title and the
 * points only. A group's name would tell anyone it reaches who the group is,
 * so it never goes in.
 */
import type { ChampionTitle } from "@/lib/results/json";
import { titleName } from "@/lib/results/summary";

/** The champion's line, naming which title: a co-champion's reads "a … co-champion". */
export function shareText({
  year,
  points,
  co,
  title,
}: {
  year: number;
  points: number;
  co: boolean;
  title: ChampionTitle;
}): string {
  const name = `${year} Saturday Slate ${titleName(title)}`;
  return `I'm ${co ? `a ${name} co-champion` : `the ${name} Champion`} with ${points} points.`;
}

/**
 * `navigator.share` with the title, text and Leaderboard link. A dismissed
 * picker rejects with an `AbortError`, which is the member changing their
 * mind, not a failure: `cancelled`, and nothing to show. Anything else is
 * `failed`, for the button to offer a copy instead.
 */
export async function shareWin(
  share: (data: ShareData) => Promise<void>,
  data: { title: string; text: string; url: string },
): Promise<"shared" | "cancelled" | "failed"> {
  try {
    await share(data);
    return "shared";
  } catch (error) {
    // By name, not `instanceof`: a `DOMException` is not an `Error` in every engine.
    return (error as { name?: unknown } | null)?.name === "AbortError" ? "cancelled" : "failed";
  }
}
