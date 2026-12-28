import { addDays } from "@/lib/day";
import type { PastCut } from "./pick";

// Long enough for a fresh cut to settle and show how it grows.
const DAYS_BEFORE_ASKING = 14;

export function asksOn(cutOn: string): string {
  return addDays(cutOn, DAYS_BEFORE_ASKING);
}

// Only the newest cut gets asked about, and only until it has an answer.
export function isDue(
  newest: Pick<PastCut, "cut_on" | "verdict"> | null | undefined,
  today: string,
): boolean {
  return !!newest && !newest.verdict && asksOn(newest.cut_on) <= today;
}
