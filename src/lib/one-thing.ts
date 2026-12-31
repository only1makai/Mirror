import { addDays, daysBetween, formatShortDay } from "@/lib/day";
import { hasDate, inText, tooCloseToStart, type Goal } from "@/lib/goal";
import {
  judgeOn,
  routineFor,
  stillJudging,
  type RoutineItem,
  type RoutineSettings,
  type RoutineStep,
} from "@/lib/routine";
import type { TipCard } from "@/lib/tip-cards";

// The one change to make after a scan. Fixed rules over the rows in
// reference_tip_cards, no model, so the same answers give the same pick. It
// goes by the user's own list, setting, check-ins and dates. It never looks at
// the photos: the scan only decides when there is a new one.

export type WeekAnswer = {
  session_id: string;
  card_id: string;
  answer: "taken" | "passed";
};

type Suggestion = {
  card: TipCard;
  // What the goal's date means for a product started now.
  note: string | null;
  // The card asks for a product the user hasn't added yet.
  toAdd: boolean;
};

export type OneThing =
  // The user already started a product since the scan, so that is the change.
  | { state: "started"; name: string }
  | ({ state: "taken" | "offer" } & Suggestion)
  | { state: "none" };

export type WeekFacts = {
  sessionId: string;
  // The day of the last full scan, in the user's time zone.
  scannedOn: string;
  today: string;
  cards: TipCard[];
  answers: WeekAnswer[];
  // Products in use now.
  items: RoutineItem[];
  settings: RoutineSettings;
  skinTypeId: string | null;
  isSensitive: boolean;
  treatments: RoutineStep[];
  goal: Goal | null;
  // Of the last seven days, today included.
  checkInDays: number;
  worseDays: number;
};

const FEW_CHECK_INS = 4;
// Three "worse" taps in a week is no time to put something new on skin.
const ROUGH_WEEK = 3;

export function oneThing(f: WeekFacts): OneThing {
  const thisWeek = f.answers.filter((a) => a.session_id === f.sessionId);
  const takenId = thisWeek.find((a) => a.answer === "taken")?.card_id;
  const taken = f.cards.find((c) => c.id === takenId);
  if (taken) return { state: "taken", ...suggest(taken, f) };

  const started = f.items.find(
    (i) => !i.product?.is_habit && i.counted_from >= f.scannedOn,
  );
  if (started) return { state: "started", name: started.product_name };

  // Offered once. Someone who passed on it has said no, and someone who took
  // it on doesn't need to hear it again.
  const seen = new Set(f.answers.map((a) => a.card_id));
  const card = f.cards
    .filter((c) => c.offer_when && !seen.has(c.id) && fits(c, f))
    .sort((a, b) => a.week_order! - b.week_order!)[0];
  return card ? { state: "offer", ...suggest(card, f) } : { state: "none" };
}

function suggest(card: TipCard, f: WeekFacts): Suggestion {
  const toAdd = !!card.product && !isCovered(card, f.items);
  return { card, toAdd, note: toAdd ? eventNote(card, f) : null };
}

// Whether something in use already does this card's job.
function isCovered(card: TipCard, items: RoutineItem[]): boolean {
  const kinds = new Set([card.product?.category, ...card.covered_by]);
  return items.some((i) => i.product && kinds.has(i.product.category));
}

function fits(card: TipCard, f: WeekFacts): boolean {
  switch (card.offer_when) {
    case "always":
      return true;
    case "event_week": {
      if (!f.goal || !hasDate(f.goal)) return false;
      const days = daysBetween(f.today, f.goal.target_on);
      return days >= 0 && days <= 7;
    }
    case "few_check_ins":
      return (
        f.checkInDays < FEW_CHECK_INS &&
        f.items.some((i) => i.counted_from <= addDays(f.today, -7))
      );
    case "missing":
      return canStart(card, f);
    case "treatment":
      return isTheirTreatment(card, f) && canStart(card, f);
    default:
      return false;
  }
}

// Starting a product follows the same warnings as adding one by hand, except
// that here a warning means it isn't suggested at all.
function canStart(card: TipCard, f: WeekFacts): boolean {
  const { product } = card;
  if (!product || product.is_habit) return false;
  if (isCovered(card, f.items)) return false;
  if (product.never_wait) return true;
  return (
    f.worseDays < ROUGH_WEEK &&
    !stillJudging(f.items, product, f.today) &&
    !(
      f.goal &&
      hasDate(f.goal) &&
      tooCloseToStart(product, f.today, f.goal.target_on)
    )
  );
}

// Only the treatment the routine already shows: for their skin type, for what
// they asked for help with, and never on sensitive skin.
function isTheirTreatment(card: TipCard, f: WeekFacts): boolean {
  if (!f.skinTypeId) return false;
  return routineFor(
    f.treatments,
    "skin",
    f.skinTypeId,
    f.isSensitive,
    f.settings,
    new Set(),
  ).shown.some((s) => s.product_category === card.product?.category);
}

function eventNote(card: TipCard, f: WeekFacts): string | null {
  const { product } = card;
  if (!product || product.never_wait || !f.goal || !hasDate(f.goal)) return null;
  if (f.goal.target_on < f.today) return null;
  const day = judgeOn({ counted_from: f.today, product });
  if (!day) return null;
  const when = `Start now and you can judge it on ${formatShortDay(day)}`;
  return day <= f.goal.target_on
    ? `${when}, in time for ${inText(f.goal)}.`
    : `${when}, which is after ${inText(f.goal)}.`;
}
