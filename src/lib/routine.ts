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
  // Still fine to start in the last weeks before an event; see goal.ts.
  ok_before_event: boolean;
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
  skip_if_sensitive: boolean;
  basis: string;
  source_url: string;
};

export type TypeOption = { id: string; display_name: string };

export const PRODUCT_COLUMNS =
  "category, name, examples, area, safety_warning, judge_after_weeks, judge_by, judge_basis, never_wait, ok_before_event";

// Joined through stack_items.product_category.
export const WITH_PRODUCT = `product:reference_products(${PRODUCT_COLUMNS})`;

export type RoutineItem = Pick<
  StackItem,
  "id" | "product_name" | "schedule"
> & {
  product: Product | null;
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

// The first day it is fair to say whether a product is working.
export function judgeOn(
  item: Pick<RoutineItem, "counted_from" | "product">,
): string {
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
  return today < day ? day : null;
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
  return items
    .filter(
      (i) =>
        tooEarlyUntil(i, today) &&
        (!adding || !i.product || i.product.area === adding.area),
    )
    .reduce<T | null>(
      (last, i) => (last && judgeOn(last) >= judgeOn(i) ? last : i),
      null,
    );
}

// Steps for one area and type, in order of use, split into things to use and
// general advice.
export function routineFor(
  steps: RoutineStep[],
  area: RoutineArea,
  typeId: string,
  isSensitive: boolean,
): { products: RoutineStep[]; advice: RoutineStep[] } {
  const mine = steps.filter((s) => {
    const type = area === "skin" ? s.skin_type_id : s.hair_type_id;
    return (
      s.area === area &&
      (type === null || type === typeId) &&
      !(isSensitive && s.skip_if_sensitive)
    );
  });
  return {
    products: mine.filter((s) => s.product_category),
    advice: mine.filter((s) => !s.product_category),
  };
}
