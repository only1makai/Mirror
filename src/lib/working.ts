import { addDays, daysBetween } from "@/lib/day";
import { judgeOn, type RoutineItem } from "@/lib/routine";
import type { SkinChange, StackItem } from "@/lib/types";

// "Is this working?": what was true before a product and what is true now,
// side by side. Mirror lines things up and the user decides. Nothing here says
// that a product worked, or why something changed.

// Whether the page may also use the daily check-in: skin taps and routine
// ticks. Set to false and it shows photos and dates only, and reads neither.
export const USE_CHECK_INS = true;

export const VERDICTS = [
  { value: "working", label: "Yes, it’s working" },
  { value: "not_sure", label: "Can’t tell" },
  { value: "not_working", label: "No" },
] as const;
export type ProductVerdict = (typeof VERDICTS)[number]["value"];

export const VERDICT_SAID: Record<ProductVerdict, string> = {
  working: "it’s working",
  not_sure: "you can’t tell",
  not_working: "it isn’t working",
};

export type TrackedItem = RoutineItem &
  Pick<StackItem, "ended_at" | "verdict" | "verdict_on">;

// Long enough that another set or two of weekly photos has been taken.
const ASK_AGAIN_DAYS = 28;

// Quick fixes wear off the same day, and sunscreen prevents damage, so neither
// has a change to look for.
export function canJudge(item: Pick<TrackedItem, "product">): boolean {
  return !item.product?.is_habit && !item.product?.never_wait;
}

// The last day this product has anything to say about: today, or the day it
// was ended.
export function lastDay(
  item: Pick<TrackedItem, "ended_at">,
  today: string,
): string {
  return item.ended_at && item.ended_at < today ? item.ended_at : today;
}

// Used for its whole waiting time, so the question is a fair one.
export function isReady(item: TrackedItem, today: string): boolean {
  const day = judgeOn(item);
  return canJudge(item) && !!day && day <= lastDay(item, today);
}

function shouldAsk(item: TrackedItem, today: string): boolean {
  if (item.ended_at || !isReady(item, today)) return false;
  if (!item.verdict) return true;
  return (
    item.verdict === "not_sure" &&
    !!item.verdict_on &&
    addDays(item.verdict_on, ASK_AGAIN_DAYS) <= today
  );
}

// One question at a time on Today: the product that has waited longest.
export function askAbout<T extends TrackedItem>(
  items: T[],
  today: string,
): T | null {
  let first: { item: T; day: string } | null = null;
  for (const item of items) {
    const day = judgeOn(item);
    if (!day || !shouldAsk(item, today)) continue;
    if (!first || day < first.day) first = { item, day };
  }
  return first?.item ?? null;
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

export type Pair<T> = { before: T; after: T; beforeIsLate: boolean };

// The last photos up to the day it started, and the latest ones since. Photos
// from the first day count as before. If there are none that early, the first
// ones after it stand in, and beforeIsLate makes the page say so.
export function pairAround<T extends { day: string }>(
  sessions: T[],
  start: string,
  end: string,
): Pair<T> | null {
  const inOrder = sessions
    .filter((s) => s.day <= end)
    .sort((a, b) => a.day.localeCompare(b.day));
  const earlier = inOrder.filter((s) => s.day <= start);
  const later = inOrder.filter((s) => s.day > start);
  const after = later.at(-1);
  const before = earlier.at(-1) ?? later[0];
  if (!after || !before || before === after) return null;
  return { before, after, beforeIsLate: earlier.length === 0 };
}

// "3 weeks before you started", "10 weeks in".
export function whenFrom(day: string, start: string): string {
  const n = daysBetween(start, day);
  if (n === 0) return "the day you started";
  const days = Math.abs(n);
  const weeks = Math.round(days / 7);
  const span =
    days < 14
      ? `${days} ${days === 1 ? "day" : "days"}`
      : `${weeks} weeks`;
  return n < 0 ? `${span} before you started` : `${span} in`;
}

// ---------------------------------------------------------------------------
// What else changed
// ---------------------------------------------------------------------------

export type OtherChange = { name: string; day: string; what: "started" | "ended" };

// Other products that came or went between two days, so a difference can't be
// put down to this one alone. Skin and hair don't blur each other, but a
// product of unknown kind could be either.
export function alsoChanged(
  items: TrackedItem[],
  item: TrackedItem,
  from: string,
  to: string,
): OtherChange[] {
  const out: OtherChange[] = [];
  for (const other of items) {
    if (other.id === item.id || !canJudge(other)) continue;
    if (item.product && other.product && item.product.area !== other.product.area)
      continue;
    const during = (day: string) => day > from && day <= to;
    if (during(other.counted_from))
      out.push({ name: other.product_name, day: other.counted_from, what: "started" });
    if (other.ended_at && during(other.ended_at))
      out.push({ name: other.product_name, day: other.ended_at, what: "ended" });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

// ---------------------------------------------------------------------------
// The daily check-in
// ---------------------------------------------------------------------------

export type Day = {
  date: string;
  skin_change: SkinChange | null;
  // Whether this product was ticked. Null when the routine wasn't filled in.
  taken: boolean | null;
};

export type SkinDays = Record<SkinChange, number> & { answered: number };

// Four weeks on each side is the PRD's hard rule for showing anything next to
// a product. Sixteen answers is four mornings a week.
const WEEKS = 4;
const MIN_ANSWERS = 16;

// The window's answers counted by day, or null when there are too few. Every
// week needs one, or two busy weeks could stand in for four.
function skinDays(days: Day[], from: string): SkinDays | null {
  const counts: SkinDays = { better: 0, same: 0, worse: 0, answered: 0 };
  const weeks = new Set<number>();
  for (const d of days) {
    const n = daysBetween(from, d.date);
    if (!d.skin_change || n < 0 || n >= WEEKS * 7) continue;
    counts[d.skin_change] += 1;
    counts.answered += 1;
    weeks.add(Math.floor(n / 7));
  }
  return counts.answered >= MIN_ANSWERS && weeks.size === WEEKS ? counts : null;
}

export const skinBeforeFrom = (start: string) => addDays(start, -WEEKS * 7);

export type SkinComparison =
  | { status: "ready"; before: SkinDays; after: SkinDays }
  // No later check-in can fill in the days before a product.
  | { status: "none_before" }
  | { status: "not_yet" };

// The four weeks before it started against the latest four weeks of use.
export function compareSkin(
  days: Day[],
  start: string,
  end: string,
): SkinComparison {
  const before = skinDays(days, skinBeforeFrom(start));
  if (!before) return { status: "none_before" };
  const from = addDays(end, 1 - WEEKS * 7);
  const after = from >= start ? skinDays(days, from) : null;
  return after ? { status: "ready", before, after } : { status: "not_yet" };
}

// How often it was ticked, out of the days the routine was filled in.
export function usage(
  days: Day[],
  start: string,
  end: string,
): { ticked: number; filled: number } {
  const used = days.filter(
    (d) => d.taken !== null && d.date >= start && d.date <= end,
  );
  return { ticked: used.filter((d) => d.taken).length, filled: used.length };
}
