import type { Verdict } from "@/lib/hair/pick";

// Which of the user's Your look picks the routine follows. Plain rules, and
// only type imports, so scripts/look-picks.test.mjs can run this file as is.

// The newest one is what they are wearing now. "Not again" drops it; "change"
// doesn't, because it is still on their head until the next cut.
export function inPlay<T extends { verdict: Verdict | null }>(
  newestFirst: T[],
): T | null {
  const newest = newestFirst[0];
  return newest && newest.verdict !== "not_again" ? newest : null;
}

// Cuts marked "2 minutes or less" are the ones that hold without product, so
// they bring no styling steps.
export function needsStyling(cut: { styling_minutes: number }): boolean {
  return cut.styling_minutes > 2;
}
