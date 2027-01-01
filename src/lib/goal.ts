import { addDays, daysBetween } from "@/lib/day";
import type { Habit, Product } from "@/lib/routine";

// What the user is getting ready for, and the plan that works back from its
// date. Fixed rules, no model: the same date always gives the same plan. The
// plan never looks at the photos, the skin taps or the name of the event, and
// nothing here says how ready anyone looks.

export type GoalKind =
  | "spring_break"
  | "summer"
  | "formal"
  | "date"
  | "interview"
  | "custom"
  | "stay_ready";

// One row of the goals table (0011_goals.sql).
export type Goal = {
  id: string;
  kind: GoalKind;
  name: string | null;
  target_on: string | null;
  started_on: string;
  ended_on: string | null;
};

export type DatedGoal = Goal & { target_on: string };

export const EVENTS: { value: Exclude<GoalKind, "stay_ready">; label: string }[] =
  [
    { value: "spring_break", label: "Spring break" },
    { value: "summer", label: "Summer" },
    { value: "formal", label: "Formal" },
    { value: "date", label: "A date" },
    { value: "interview", label: "Interview" },
    { value: "custom", label: "Something else" },
  ];

export const MAX_NAME = 40;
// Further out than this is almost always a mistyped year.
export const MAX_DAYS_AHEAD = 730;

export function hasDate(goal: Goal): goal is DatedGoal {
  return goal.target_on !== null;
}

export function titleOf(goal: Pick<Goal, "kind" | "name">): string {
  if (goal.kind === "stay_ready") return "Stay Ready";
  if (goal.kind === "custom") return goal.name ?? "Your event";
  return EVENTS.find((e) => e.value === goal.kind)!.label;
}

// The same thing in the middle of a sentence: "after your formal".
const IN_TEXT: Record<Exclude<GoalKind, "custom" | "stay_ready">, string> = {
  spring_break: "spring break",
  summer: "summer",
  formal: "your formal",
  date: "your date",
  interview: "your interview",
};
export function inText(goal: Pick<Goal, "kind" | "name">): string {
  return goal.kind === "custom" || goal.kind === "stay_ready"
    ? titleOf(goal)
    : IN_TEXT[goal.kind];
}

// A starting point for the two events with a usual time of year. School breaks
// differ, so the form always asks the user to check it.
export function suggestedDate(kind: GoalKind, today: string): string | null {
  const monthDay =
    kind === "spring_break" ? "03-20" : kind === "summer" ? "06-15" : null;
  if (!monthDay) return null;
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-${monthDay}`;
  return thisYear > today ? thisYear : `${year + 1}-${monthDay}`;
}

// Null when the date can be used, otherwise what to tell the user.
export function dateProblem(day: string, today: string): string | null {
  // Feb 30 parses as Mar 2, so a real day is one that comes back unchanged.
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !Number.isNaN(Date.parse(day)) &&
    addDays(day, 0) === day;
  if (!valid) return "Pick a date.";
  if (day < today) return "That date has passed. Pick one from today on.";
  if (daysBetween(today, day) > MAX_DAYS_AHEAD) {
    return "Pick a date within the next two years.";
  }
  return null;
}

export function timeLeft(targetOn: string, today: string): string {
  const days = daysBetween(today, targetOn);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `${days} days to go`;
  return `${Math.floor(days / 7)} weeks to go`;
}

// ---------------------------------------------------------------------------
// The plan
// ---------------------------------------------------------------------------

const FULL_ROUTINE_DAYS = 12 * 7;
const NOTHING_NEW_DAYS = 4 * 7;
// The week for the final haircut is Mirror's own pick, not research.
const LAST_DAYS = 7;

export type PlanStep = {
  text: string;
  // The screen in Mirror where it gets done.
  href?: string;
  // Whose advice it is, as on every other tip in the app.
  basis: string;
  source?: string;
};

export type Stage = {
  id: "routine" | "basics" | "nothing_new" | "last_week";
  title: string;
  from: string;
  to: string;
  steps: PlanStep[];
};

const MIRROR = "Mirror’s plan";
const AAD_ACNE = {
  basis: "Dermatologist advice (AAD)",
  source: "https://www.aad.org/public/diseases/acne/diy/wont-clear",
};
const FACIAL_SWELLING = {
  basis: "Doctor advice (Cleveland Clinic)",
  source: "https://my.clevelandclinic.org/health/symptoms/facial-swelling",
};
const NO_NEW_PRODUCTS = {
  basis: "Skincare professionals’ advice",
  source:
    "https://www.stylist.co.uk/beauty/skincare/how-long-to-prepare-skin-for-an-event/863428",
};

// The stages still ahead, the current one first. Empty once the day is over.
// keptCut is a cut the user has told Mirror to keep, if there is one.
export function planFor(
  targetOn: string,
  today: string,
  keptCut: string | null = null,
): Stage[] {
  const before = (days: number) => addDays(targetOn, -days);
  const stages: Stage[] = [
    {
      id: "routine",
      title: "Set up your full routine",
      from: today,
      to: before(FULL_ROUTINE_DAYS),
      steps: [
        {
          text: "Build your morning and night routine, one new product at a time.",
          href: "/you",
          basis: MIRROR,
        },
        {
          text: "If you get acne, start treating it now. It can take two to three months or longer to clear.",
          ...AAD_ACNE,
        },
        {
          text: "Test a haircut while there’s time to change it.",
          href: "/you/hair",
          basis: MIRROR,
        },
      ],
    },
    {
      id: "basics",
      title: "Basics, plus one new thing at a time",
      from: before(FULL_ROUTINE_DAYS - 1),
      to: before(NOTHING_NEW_DAYS),
      steps: [
        {
          text: "Cleanser, moisturizer and sunscreen come first. Add anything else one product at a time.",
          href: "/you",
          basis: MIRROR,
        },
        {
          text: "Acne treatment needs at least 4 weeks to work, so start early in this stretch or leave it for after.",
          ...AAD_ACNE,
        },
        {
          text: "Test a haircut early on, so it has time to grow out.",
          href: "/you/hair",
          basis: MIRROR,
        },
      ],
    },
    {
      id: "nothing_new",
      title: "Nothing new on your skin",
      from: before(NOTHING_NEW_DAYS - 1),
      to: before(LAST_DAYS + 1),
      steps: [
        {
          text: "Keep using what you already use. Moisturizer and sunscreen are fine to add. Save anything else for after.",
          ...NO_NEW_PRODUCTS,
        },
        {
          text: "Tidy your brows, and take off less than you think.",
          href: "/you/brows",
          basis: MIRROR,
        },
        {
          text: keptCut
            ? `Book your final haircut: ${keptCut}, the one you kept.`
            : "Book your final haircut, and pick one you’ve had before.",
          href: "/you/hair",
          basis: MIRROR,
        },
      ],
    },
    {
      id: "last_week",
      title: "Only what already works for you",
      from: before(LAST_DAYS),
      to: targetOn,
      steps: [
        {
          text: keptCut
            ? `Get your final haircut: ${keptCut} again.`
            : "Get your final haircut, one you’ve had before.",
          href: keptCut ? "/you/barber" : "/you/hair",
          basis: MIRROR,
        },
        {
          text: "No new products at all. Stick to your usual steps.",
          ...NO_NEW_PRODUCTS,
        },
        {
          text: "If your face is puffy in the morning, some of that is normal and fades in a few hours. A cold cloth can help.",
          href: "/tips#face_puffy",
          ...FACIAL_SWELLING,
        },
      ],
    },
  ];
  return stages
    .filter((s) => s.to >= today)
    .map((s) => (s.from < today ? { ...s, from: today } : s));
}

// Whether starting a product that day is too close to the event to find out
// how it treats you. Only ever warns, like the one-change-at-a-time check.
// Sunscreen never warns: protecting skin matters more.
export function tooCloseToStart(
  product: Pick<
    Product | Habit,
    "area" | "never_wait" | "ok_before_event" | "is_habit"
  > | null,
  startedOn: string,
  targetOn: string,
): boolean {
  if (product?.never_wait) return false;
  // A cold cloth is as safe the morning of the event as any other day.
  if (product?.is_habit && product.ok_before_event) return false;
  const days = daysBetween(startedOn, targetOn);
  if (days < 0) return false;
  if (days <= LAST_DAYS) return true;
  return (
    days < NOTHING_NEW_DAYS &&
    product?.area !== "hair" &&
    !product?.ok_before_event
  );
}

// The newest cut the user said to keep, unless they have since changed their
// mind about that same cut. Expects newest first.
export function keptCutId(
  cuts: { haircut_id: string; verdict: string | null }[],
): string | null {
  const judged = new Set<string>();
  for (const c of cuts) {
    if (!c.verdict || judged.has(c.haircut_id)) continue;
    if (c.verdict === "keep") return c.haircut_id;
    judged.add(c.haircut_id);
  }
  return null;
}
