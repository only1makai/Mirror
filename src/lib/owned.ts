import { formatShortDay } from "@/lib/day";
import { tooCloseToStart } from "@/lib/goal";
import type { UpcomingEvent } from "@/lib/goal-load";
import {
  isTreatment,
  judgeOn,
  stillJudging,
  treatmentInUse,
  type Basic,
  type Habit,
  type Product,
  type RoutineItem,
  type RoutineSettings,
  type RoutineStep,
} from "@/lib/routine";

// Turns the products someone already owns into a morning and a night, points
// out what clashes, and names one missing basic. Fixed rules, no model: when
// and in what order a kind is used are rows in 0015_own_products.sql. Nothing
// here ever stops the user, and nothing here says a product is good or bad.

// ---------------------------------------------------------------------------
// Working out what a typed product is
// ---------------------------------------------------------------------------

// Our skin kinds are for the face, so a body wash is not a cleanser.
const NOT_FOR_THE_FACE = ["body", "hand", "foot", "lip", "nail", "shaving"];

const wordsIn = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

// A guess to fill in the form with, never a saved answer. Null when two kinds
// fit equally well: asking beats guessing wrong.
export function guessKind(name: string, products: Product[]): Product | null {
  // Under SPF 30 is less than dermatologists suggest, so it isn't a reason to
  // count a moisturizer as someone's sunscreen.
  const spf = name.match(/spf\s*(\d+)/i);
  const words = new Set(wordsIn(name));
  if (spf && Number(spf[1]) < 30) words.delete("spf");
  let best: Product | null = null;
  let most = 0;
  for (const p of products) {
    if (p.area === "skin" && NOT_FOR_THE_FACE.some((w) => words.has(w))) continue;
    for (const entry of p.name_words) {
      const need = wordsIn(entry);
      if (need.length < most || !need.every((w) => words.has(w))) continue;
      if (need.length > most) {
        best = p;
        most = need.length;
      } else if (best !== p) {
        best = null;
      }
    }
  }
  return best;
}

// How long they've used it, in answers people can give without looking it up.
// Each one becomes a rough start date. The last is past the longest wait of
// any kind, 12 weeks, so a product used for months can be judged now.
export const USED_FOR = [
  { value: "not_yet", label: "Not using it", daysAgo: null },
  { value: "weeks", label: "Under a month", daysAgo: 14 },
  { value: "months", label: "1 to 3 months", daysAgo: 60 },
  { value: "long", label: "Longer", daysAgo: 120 },
] as const;
export type UsedFor = (typeof USED_FOR)[number]["value"];

// ---------------------------------------------------------------------------
// The day, in order
// ---------------------------------------------------------------------------

type Placed = Pick<RoutineItem, "product" | "schedule">;

// Face first, then hair, then anything Mirror doesn't know the place of.
function place({ product }: Placed): number {
  if (product?.use_order == null) return 1000;
  return product.use_order + (!product.is_habit && product.area === "hair" ? 100 : 0);
}

export function inOrder<T extends Placed>(items: T[]): T[] {
  return [...items].sort((a, b) => place(a) - place(b));
}

export function dayPlan<T extends Placed>(
  items: T[],
): { morning: T[]; night: T[]; wash: T[] } {
  const sorted = inOrder(items);
  return {
    // Same as the check-in: no schedule at all counts as morning.
    morning: sorted.filter((i) => i.schedule !== "pm" && i.schedule !== "wash"),
    night: sorted.filter((i) => i.schedule === "pm" || i.schedule === "both"),
    wash: sorted.filter((i) => i.schedule === "wash"),
  };
}

// ---------------------------------------------------------------------------
// Clashes
// ---------------------------------------------------------------------------

const AAD = "Dermatologist advice (AAD)";
const NIGHT = {
  basis: AAD,
  source:
    "https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol",
};
const EXFOLIATE = {
  basis: AAD,
  source:
    "https://www.aad.org/public/everyday-care/skin-care-secrets/routine/safely-exfoliate-at-home",
};
const ONE_AT_A_TIME = {
  basis: AAD,
  source: "https://www.aad.org/public/diseases/acne/diy/adult-acne-treatment",
};
const SUNSCREEN = {
  basis: AAD,
  source:
    "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men",
};
const MIRROR = { basis: "Mirror’s rule of thumb" };

export type Fix = "to_night" | "to_morning" | "put_away";
export type Problem = {
  item: RoutineItem;
  text: string;
  fix: Fix;
  basis: string;
  source?: string;
};

const productOf = (i: RoutineItem): Product | null =>
  i.product && !i.product.is_habit ? i.product : null;
const overlaps = (a: RoutineItem, b: RoutineItem) =>
  a.schedule === b.schedule || a.schedule === "both" || b.schedule === "both";

// One per product at most, the one that matters more first. A prescription is
// never the thing to change.
export function problemsIn(active: RoutineItem[], isSensitive: boolean): Problem[] {
  // Longest in use first, so the product someone is used to is the one kept.
  const items = active
    .filter((i) => productOf(i))
    .sort((a, b) => a.counted_from.localeCompare(b.counted_from));
  const prescription = items.find((i) => productOf(i)!.is_prescription);
  const strong = items.filter((i) => productOf(i)!.is_strong);

  const out: Problem[] = [];
  for (const item of items) {
    const p = productOf(item)!;
    if (p.is_prescription) continue;
    const name = item.product_name;

    if ((p.is_strong || p.is_scrub) && isSensitive) {
      out.push({
        item,
        text: `You marked your skin as sensitive, and ${name} can irritate it. Leave it out until you’ve asked a dermatologist.`,
        fix: "put_away",
        ...(p.is_scrub ? EXFOLIATE : MIRROR),
      });
    } else if (p.is_strong && prescription) {
      out.push({
        item,
        text: `Ask your doctor or pharmacist before using ${name} along with ${prescription.product_name}.`,
        fix: "put_away",
        ...MIRROR,
      });
    } else if (p.is_strong && strong[0] !== item) {
      out.push({
        item,
        text: `${strong[0].product_name} and ${name} can both irritate skin, more so together. Keep ${strong[0].product_name} and put ${name} away for now.`,
        fix: "put_away",
        ...ONE_AT_A_TIME,
      });
    } else if (p.is_scrub && (strong.length > 0 || prescription)) {
      const other = (prescription ?? strong[0]).product_name;
      out.push({
        item,
        text: `Skip ${name} while you use ${other}. Scrubbing on top of it can dry your skin out or cause breakouts.`,
        fix: "put_away",
        ...EXFOLIATE,
      });
    } else if (p.night_only && item.schedule !== "pm") {
      out.push({
        item,
        text: `Use ${name} at night only, and wear sunscreen in the day.`,
        fix: "to_night",
        ...NIGHT,
      });
    } else if (
      p.fills.includes("sunscreen") &&
      (item.schedule === "pm" ||
        (item.schedule === "both" && !p.fills.includes("moisturizer")))
    ) {
      out.push({
        item,
        text: `${name} protects you from the sun, so it goes on in the morning, not at night.`,
        fix: "to_morning",
        ...SUNSCREEN,
      });
    } else {
      // Acne washes don't count: swapping one with a gentle cleanser is normal.
      const same = items.find(
        (i) =>
          i !== item &&
          items.indexOf(i) < items.indexOf(item) &&
          !p.is_strong &&
          !productOf(i)!.is_strong &&
          p.fills.length === 1 &&
          p.fills[0] !== "sunscreen" &&
          productOf(i)!.fills.length === 1 &&
          productOf(i)!.fills[0] === p.fills[0] &&
          overlaps(i, item),
      );
      if (same) {
        out.push({
          item,
          text: `${same.product_name} and ${name} do the same job. Finish one, then open the other.`,
          fix: "put_away",
          ...MIRROR,
        });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// What to start, and what is missing
// ---------------------------------------------------------------------------

// Sunscreen first: it can start any day, and it is the one people miss most.
const BASICS: Basic[] = ["sunscreen", "cleanser", "moisturizer"];

type Situation = {
  active: RoutineItem[];
  shelf: RoutineItem[];
  steps: RoutineStep[];
  settings: RoutineSettings;
  isSensitive: boolean;
  event: UpcomingEvent | null;
  today: string;
};

export type Gap = {
  basic: Basic;
  // The one they own already, if any.
  owned: RoutineItem | null;
  // What to look for, for this skin type. Null when no type is saved.
  kind: Product | null;
  step: RoutineStep | null;
  // Set when something new is still being judged.
  wait: { until: string; name: string } | null;
};

// The product a new one would get mixed up with. Moisturizer doesn't wait for a
// strong product to be judged, because it is what eases the irritation (AAD,
// the NIGHT source above).
function mixedUpWith(
  active: RoutineItem[],
  product: Product | null,
  today: string,
): { item: RoutineItem; until: string } | null {
  const easesStrong = product?.fills.includes("moisturizer") ?? false;
  const item = stillJudging(
    easesStrong ? active.filter((i) => !productOf(i)?.is_strong) : active,
    product,
    today,
  );
  const until = item && judgeOn(item);
  return item && until ? { item, until } : null;
}

const missingBasics = (active: RoutineItem[]) =>
  BASICS.filter((b) => !active.some((i) => i.product?.fills.includes(b)));

// The one missing basic, never a shopping list. `heldFor` is a basic that has
// to wait for the event, so "nothing missing" is only said when it is true.
export function findGap(
  s: Situation & { kinds: (Product | Habit)[]; skinType: string | null },
): { gap: Gap | null; heldFor: Basic | null } {
  let heldFor: Basic | null = null;
  for (const basic of missingBasics(s.active)) {
    const step =
      s.steps.find(
        (x) =>
          x.area === "skin" &&
          x.shown_at === "simple" &&
          (x.skin_type_id === null || x.skin_type_id === s.skinType) &&
          s.kinds.find((k) => k.category === x.product_category)?.fills.includes(basic),
      ) ?? null;
    const isFor = (k: Product | Habit | null): k is Product =>
      !!k && !k.is_habit && !k.is_strong && k.fills.includes(basic);
    const kind =
      s.kinds.filter(isFor).find((k) => k.category === step?.product_category) ?? null;
    const owned = s.shelf.find((i) => isFor(i.product)) ?? null;
    // Without a skin type there is no exact kind, but the rules for waiting
    // are the same for every kind that covers this basic.
    const product = owned
      ? productOf(owned)
      : (kind ?? s.kinds.find(isFor) ?? null);
    if (s.event && tooCloseToStart(product, s.today, s.event.on)) {
      heldFor ??= basic;
      continue;
    }
    const clash = mixedUpWith(s.active, product, s.today);
    return {
      gap: {
        basic,
        owned,
        kind,
        step,
        wait: clash && { until: clash.until, name: clash.item.product_name },
      },
      heldFor,
    };
  }
  return { gap: null, heldFor };
}

// Why something on the shelf should stay there for now, or null if today is a
// fine day to start it. Only ever advice: the page still lets them start it.
export function holdReason(item: RoutineItem, s: Situation): string | null {
  const p = productOf(item);
  if (p?.is_prescription) return null;
  const treatment = isTreatment(s.steps, p);

  if (
    s.isSensitive &&
    p &&
    (p.is_strong ||
      p.is_scrub ||
      s.steps.some((x) => x.skip_if_sensitive && x.product_category === p.category))
  ) {
    return "Your skin is marked as sensitive. Ask a dermatologist first.";
  }
  if (s.event && tooCloseToStart(item.product, s.today, s.event.on)) {
    return `Save it for after ${s.event.name}.`;
  }
  const prescription = s.active.find((i) => productOf(i)?.is_prescription);
  if (prescription && p && (treatment || p.is_scrub)) {
    return `Ask your doctor or pharmacist before using it with ${prescription.product_name}.`;
  }
  if (p?.is_scrub) {
    const strong = s.active.find((i) => productOf(i)?.is_strong);
    if (strong) return `Not while you use ${strong.product_name}.`;
  }
  const other = treatmentInUse(s.steps, p, s.active);
  if (other) {
    return `You already use ${other.product_name}. One treatment at a time.`;
  }
  // Everything it covers is covered already. A moisturizer with SPF still adds
  // sunscreen for someone who has none.
  if (p && p.fills.length > 0) {
    const missing = missingBasics(s.active);
    if (!p.fills.some((b) => missing.includes(b))) {
      const same = s.active.find((i) =>
        i.product?.fills.some((b) => p.fills.includes(b)),
      )!;
      return `Open it when ${same.product_name} runs out.`;
    }
  }
  if (p?.area === "skin" && p.fills.length === 0 && s.settings.effort === "simple") {
    return "An extra step. You’re set to Simple, so it can wait.";
  }
  const clash = mixedUpWith(s.active, p, s.today);
  return clash
    ? `Wait until ${formatShortDay(clash.until)}, when you can judge ${clash.item.product_name}.`
    : null;
}
