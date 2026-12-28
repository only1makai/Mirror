import { addDays, dayIn } from "@/lib/day";
import { type Schedule, type StackItem } from "@/lib/types";

// Care routines and the waiting time before a product can be judged. The
// routines themselves are rows in reference_routine_steps (0007_routines.sql),
// so the advice can be read and edited without touching this code. The same
// answers always give the same routine: no model is involved.

export type RoutineArea = "skin" | "hair";

export type Product = {
  category: string;
  name: string;
  examples: string;
  area: RoutineArea;
  safety_warning: string | null;
  judge_after_weeks: number;
  judge_by: string;
  judge_basis: string;
  never_wait: boolean;
  is_habit: false;
  // Still fine to start in the last weeks before an event; see goal.ts.
  ok_before_event: boolean;
};

// A quick fix, like a cold cloth. It wears off the same day, so it has no date
// to be judged on and can't blur what a product did.
export type Habit = Pick<
  Product,
  "category" | "name" | "safety_warning" | "never_wait" | "ok_before_event"
> & { is_habit: true; area: null };

// How many steps the user wants. Adds steps, never stronger ones.
export const EFFORTS = [
  {
    value: "simple",
    label: "Simple",
    adds: "Cleanser, moisturizer and sunscreen, plus washing your hair. A good place to start.",
  },
  {
    value: "standard",
    label: "Standard",
    adds: "Simple, plus one treatment for shine, breakouts or dryness.",
  },
  {
    value: "extra",
    label: "Extra",
    adds: "Standard, plus hair styling and small things like a cold cloth.",
  },
] as const;
export type Effort = (typeof EFFORTS)[number]["value"];

export const HELP_LABEL = {
  shine: "Shine",
  breakouts: "Breakouts",
  dryness: "Dryness",
} as const;
export type HelpsWith = keyof typeof HELP_LABEL;

// One row of routine_settings (0012_routine_effort.sql).
export type RoutineSettings = { effort: Effort; helps_with: HelpsWith | null };
export const GENTLE_START: RoutineSettings = {
  effort: "simple",
  helps_with: null,
};

export type RoutineStep = {
  id: string;
  area: RoutineArea;
  skin_type_id: string | null;
  hair_type_id: string | null;
  title: string;
  body: string;
  product_category: string | null;
  schedule: Schedule | null;
  is_optional: boolean;
  shown_at: Effort;
  helps_with: HelpsWith | null;
  skip_if_sensitive: boolean;
  basis: string;
  source_url: string;
};

export type TypeOption = { id: string; display_name: string };

export const PRODUCT_COLUMNS =
  "category, name, examples, area, safety_warning, judge_after_weeks, judge_by, judge_basis, never_wait, ok_before_event, is_habit";

// Joined through stack_items.product_category.
export const WITH_PRODUCT = `product:reference_products(${PRODUCT_COLUMNS})`;

export type RoutineItem = Pick<
  StackItem,
  "id" | "product_name" | "schedule"
> & {
  product: Product | Habit | null;
  // The day the wait is counted from; see withStartDay.
  counted_from: string;
};

// Products added before a start date was required count from the day they were
// added, in the user's time zone.
export function withStartDay<
  T extends Pick<StackItem, "started_at" | "created_at">,
>(items: T[], timeZone: string): (T & { counted_from: string })[] {
  return items.map((i) => ({
    ...i,
    counted_from: i.started_at ?? dayIn(timeZone, new Date(i.created_at)),
  }));
}

// For something the user typed that isn't one of our kinds. The PRD puts the
// skincare delay at 6 to 12 weeks; an unknown product gets the long end, since
// calling it too soon is the mistake this exists to prevent.
const UNKNOWN_PRODUCT_WEEKS = 12;

// The first day it is fair to say whether a product is working. Null for a
// habit, which has nothing to wait for.
export function judgeOn(
  item: Pick<RoutineItem, "counted_from" | "product">,
): string | null {
  if (item.product?.is_habit) return null;
  return addDays(
    item.counted_from,
    (item.product?.judge_after_weeks ?? UNKNOWN_PRODUCT_WEEKS) * 7,
  );
}

export function tooEarlyUntil(
  item: Pick<RoutineItem, "counted_from" | "product">,
  today: string,
): string | null {
  const day = judgeOn(item);
  return day && today < day ? day : null;
}

// The product a new one would get mixed up with, if any: the one still being
// judged for longest. Skin and hair don't blur each other, but a product of
// unknown kind could be either. This only ever warns; it never blocks an add.
export function stillJudging<T extends RoutineItem>(
  items: T[],
  adding: Product | null,
  today: string,
): T | null {
  if (adding?.never_wait) return null;
  let last: { item: T; until: string } | null = null;
  for (const item of items) {
    const until = tooEarlyUntil(item, today);
    if (!until) continue;
    if (adding && item.product && item.product.area !== adding.area) continue;
    if (!last || until > last.until) last = { item, until };
  }
  return last?.item ?? null;
}

// What is true for this type, whatever the setting.
function stepsFor(
  steps: RoutineStep[],
  area: RoutineArea,
  typeId: string,
  isSensitive: boolean,
): RoutineStep[] {
  return steps.filter((s) => {
    const type = area === "skin" ? s.skin_type_id : s.hair_type_id;
    return (
      s.area === area &&
      (type === null || type === typeId) &&
      !(isSensitive && s.skip_if_sensitive)
    );
  });
}

const level = (e: Effort) => EFFORTS.findIndex((x) => x.value === e);

// Steps for one area and type, in order of use, split into the ones this
// setting shows and general advice, which is the same at every setting.
// Anything already in use always shows: a lower setting stops suggesting, it
// never takes away.
export function routineFor(
  steps: RoutineStep[],
  area: RoutineArea,
  typeId: string,
  isSensitive: boolean,
  settings: RoutineSettings,
  inUse: ReadonlySet<string>,
): { shown: RoutineStep[]; advice: RoutineStep[] } {
  const mine = stepsFor(steps, area, typeId, isSensitive);
  // An answer given for one skin type may have no treatment for another.
  const help = helpFor(steps, typeId, isSensitive).find(
    (h) => h === settings.helps_with,
  );
  const isAdvice = (s: RoutineStep) =>
    !s.product_category && s.shown_at === "simple";
  return {
    shown: mine.filter(
      (s) =>
        !isAdvice(s) &&
        ((s.product_category && inUse.has(s.product_category)) ||
          (level(s.shown_at) <= level(settings.effort) &&
            (!s.helps_with || s.helps_with === help))),
    ),
    advice: mine.filter(isAdvice),
  };
}

// What Standard can help with for this skin. Empty when sensitive skin rules
// every treatment out.
export function helpFor(
  steps: RoutineStep[],
  typeId: string,
  isSensitive: boolean,
): HelpsWith[] {
  const mine = stepsFor(steps, "skin", typeId, isSensitive);
  return (Object.keys(HELP_LABEL) as HelpsWith[]).filter((h) =>
    mine.some((s) => s.product_category && s.helps_with === h),
  );
}

// The treatment already in use that a new one would be stacked on, if any.
export function treatmentInUse(
  steps: RoutineStep[],
  adding: RoutineStep,
  active: RoutineItem[],
): RoutineItem | null {
  if (!adding.helps_with || !adding.product_category) return null;
  const treatments = new Set(
    steps.filter((s) => s.helps_with).map((s) => s.product_category),
  );
  return (
    active.find(
      (i) =>
        i.product &&
        i.product.category !== adding.product_category &&
        treatments.has(i.product.category),
    ) ?? null
  );
}
