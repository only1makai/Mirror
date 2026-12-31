import { addDays } from "@/lib/day";

// Spot check: which advice goes with what the user says about one pimple.
// Plain rules over the rows in reference_spot_advice (0017_spot_check.sql). No
// model, no photo, and nothing here names a condition.

export type Look = "red_bump" | "white_tip" | "deep";
export type Sign = "fever" | "spreading" | "near_eye" | "not_healing";

export type SpotAdvice = {
  id: string;
  shown_for: (Look | Sign)[];
  // 'instead' takes the place of a 'tonight' row that doesn't suit the user.
  part: "tonight" | "instead" | "mark" | "next";
  part_order: number;
  verdict: "works" | "small" | "quick" | "doctor";
  title: string;
  body: string;
  how_long: string | null;
  evidence: string;
  risk: string;
  basis: string;
  source_url: string;
  evidence_url: string | null;
  checked_on: string;
  skip_if_sensitive: boolean;
  not_with: string[];
};

export const VERDICT_LABEL: Record<SpotAdvice["verdict"], string> = {
  works: "Works",
  small: "Small evidence",
  quick: "Quick fix",
  doctor: "Doctor first",
};

export const LOOK_LABEL: Record<Look, string> = {
  red_bump: "Red bump",
  white_tip: "White tip",
  deep: "Deep or painful",
};

// Null means not answered yet.
export type SpotAnswers = {
  signs: Sign[] | null;
  whiteTip: boolean | null;
  deep: boolean | null;
  hurts: boolean | null;
};

// Null while there is still something to ask, or when there's a warning sign,
// which settles it whatever the spot looks like.
export function lookOf(a: SpotAnswers): Look | null {
  if (!a.signs || a.signs.length > 0) return null;
  // Deep or painful wins over a white tip: it's the one that needs a doctor.
  if (a.deep || a.hurts) return "deep";
  if (a.whiteTip === null || a.deep === null || a.hurts === null) return null;
  return a.whiteTip ? "white_tip" : "red_bump";
}

// What Mirror already knows that changes tonight's step.
export type AboutUser = {
  isSensitive: boolean;
  inUse: { name: string; category: string | null }[];
};

export type SpotAnswer = {
  tonight: SpotAdvice[];
  // Why tonight's usual step was swapped for a gentler one, if it was.
  swapped: string | null;
  // Mark and next, in that order. Empty for a warning sign.
  after: SpotAdvice[];
};

const byOrder = (x: SpotAdvice, y: SpotAdvice) => x.part_order - y.part_order;

// Null when the rows can't answer safely. Showing a home tip without the
// doctor it belongs with is worse than showing nothing, so the page says to
// see a doctor instead.
export function adviceFor(
  rows: SpotAdvice[],
  what: Look | Sign[],
  user: AboutUser,
): SpotAnswer | null {
  if (typeof what !== "string") {
    const tonight = rows
      .filter(
        (r) =>
          r.verdict === "doctor" && r.shown_for.some((s) => what.some((w) => w === s)),
      )
      .sort(byOrder);
    const covered = what.every((w) =>
      tonight.some((r) => r.shown_for.includes(w)),
    );
    return what.length > 0 && covered
      ? { tonight, swapped: null, after: [] }
      : null;
  }

  const mine = rows.filter((r) => r.shown_for.includes(what)).sort(byOrder);
  let tonight = mine.filter((r) => r.part === "tonight");
  if (what === "deep" && tonight[0]?.verdict !== "doctor") return null;

  let swapped: string | null = null;
  for (const r of tonight) {
    if (r.skip_if_sensitive && user.isSensitive) {
      swapped = "Because your skin is sensitive, this skips the usual acne gel.";
      break;
    }
    const clash = user.inUse.find(
      (i) => i.category && r.not_with.includes(i.category),
    );
    if (clash) {
      swapped = `You already use ${clash.name}. A second treatment on top makes irritation more likely.`;
      break;
    }
  }
  if (swapped) tonight = mine.filter((r) => r.part === "instead");
  if (tonight.length === 0) return null;

  return {
    tonight,
    swapped,
    after: [
      ...mine.filter((r) => r.part === "mark"),
      ...mine.filter((r) => r.part === "next"),
    ],
  };
}

// ---------------------------------------------------------------------------
// Products started lately
// ---------------------------------------------------------------------------

const RECENT_DAYS = 6 * 7;

// What was new on the skin before the spot showed up. Something to look at,
// never a cause. Hair products and quick fixes stay out; one of unknown kind
// stays in, because it could be for skin.
export function startedLately<
  T extends {
    counted_from: string;
    product: { area: string | null; is_habit: boolean } | null;
  },
>(items: T[], today: string): T[] {
  return items.filter(
    (i) =>
      i.counted_from <= today &&
      i.counted_from >= addDays(today, -RECENT_DAYS) &&
      (!i.product || (i.product.area === "skin" && !i.product.is_habit)),
  );
}

// ---------------------------------------------------------------------------
// The follow-up question
// ---------------------------------------------------------------------------

export type Outcome = "gone" | "still_there" | "worse";

// One row of spot_checks.
export type Spot = {
  id: string;
  look: Look;
  seen_on: string;
  ask_on: string;
  outcome: Outcome | null;
};

const FIRST_ASK_DAYS = 7;
// Asked at most twice. By then a spot that's still there needs a dermatologist.
const LAST_ASK_DAYS = 28;

export function firstAsk(seenOn: string): string {
  return addDays(seenOn, FIRST_ASK_DAYS);
}

export function isSpotDue(
  spot: Pick<Spot, "ask_on" | "outcome">,
  today: string,
): boolean {
  return !spot.outcome && spot.ask_on <= today;
}

// What an answer changes. "Still there" in the first weeks is normal for a
// plain pimple, so it is asked about once more instead of being settled.
export function afterAnswer(
  spot: Pick<Spot, "look" | "seen_on">,
  outcome: Outcome,
  today: string,
): { outcome: Outcome } | { ask_on: string } {
  const lastAsk = addDays(spot.seen_on, LAST_ASK_DAYS);
  return outcome === "still_there" && spot.look !== "deep" && today < lastAsk
    ? { ask_on: lastAsk }
    : { outcome };
}
