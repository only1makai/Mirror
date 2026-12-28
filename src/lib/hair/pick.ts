// Chooses the haircuts on the hair card. Plain rules over the rows in
// reference_haircuts and reference_haircut_advice: no model, no randomness, so
// the same answers always give the same picks.
//
// Nothing here is a score. Cuts are ruled out by yes/no questions, then put in
// order by more yes/no questions, one at a time. Don't add those up, weight
// them or show the order as a rank.
//
// No imports, so scripts/verify-haircuts.mjs can run this file as it is.

export const THICKNESSES = ["fine", "medium", "thick"] as const;
export type Thickness = (typeof THICKNESSES)[number];

export const STYLING_MINUTES = [2, 5, 10] as const;

export const COWLICKS = ["front", "crown"] as const;
export type Cowlick = (typeof COWLICKS)[number];

// The CHECK constraints in 0006_haircuts.sql hold the same list.
export const FEATURE_LABEL = {
  very_short_sides: "Very short sides",
  fuller_sides: "Fuller sides",
  fringe: "Fringe",
  height: "Height on top",
  length: "Longer hair",
  middle_part: "Middle part",
  side_part: "Side part",
  natural_texture: "Natural texture",
} as const;
export type Feature = keyof typeof FEATURE_LABEL;
export const FEATURES = Object.keys(FEATURE_LABEL) as Feature[];

export const VERDICTS = ["keep", "change", "not_again"] as const;
export type Verdict = (typeof VERDICTS)[number];

export type Cut = {
  id: string;
  display_name: string;
  hair_types: string[];
  thicknesses: Thickness[];
  styling_minutes: number;
  features: Feature[];
  hair_reason: string;
  reason_about: "hair_type" | "thickness";
  upkeep: string;
  say_this: string;
  avoid: string;
  watch_for: string;
  is_offered: boolean;
};

export type Advice = {
  face_shape_id: string | null;
  cowlick: Cowlick | null;
  effect: "helps" | "avoid" | "tell_barber";
  feature: Feature | null;
  advice: string;
};

export type Answers = {
  hairType: string;
  thickness: Thickness;
  stylingMinutes: number;
  cowlicks: Cowlick[];
  likes: Feature[];
  nevers: Feature[];
  // None for "not sure", two when the user is between two shapes.
  faceShapes: string[];
};

export type PastCut = {
  haircut_id: string;
  cut_on: string;
  created_at: string;
  verdict: Verdict | null;
};

export type Pick = {
  cut: Cut;
  reason: string;
  basis: "Barber practice" | "Worked on you";
  // What the reason rests on, so the user can say it's wrong.
  about: "hair_type" | "thickness" | "history" | { faceShape: string };
};

export const PICK_COUNT = 3;

// The user's latest word on each cut. Someone can keep a cut in March and go
// off it in May.
export function latestVerdicts(history: PastCut[]): Map<string, Verdict> {
  const out = new Map<string, Verdict>();
  const newestFirst = [...history].sort(
    (a, b) =>
      b.cut_on.localeCompare(a.cut_on) ||
      b.created_at.localeCompare(a.created_at),
  );
  for (const h of newestFirst) {
    if (h.verdict && !out.has(h.haircut_id)) out.set(h.haircut_id, h.verdict);
  }
  return out;
}

function choose(
  cuts: Cut[],
  advice: Advice[],
  a: Answers,
  verdicts: Map<string, Verdict>,
): Cut[] {
  const kept = (c: Cut) => verdicts.get(c.id) === "keep";
  const has = (c: Cut, effect: Advice["effect"], rows: Advice[]) =>
    rows.some(
      (r) => r.effect === effect && r.feature && c.features.includes(r.feature),
    );
  const forFace = advice.filter(
    (r) => r.face_shape_id && a.faceShapes.includes(r.face_shape_id),
  );
  const forCowlick = advice.filter(
    (r) => r.cowlick && a.cowlicks.includes(r.cowlick),
  );

  const possible = cuts.filter(
    (c) =>
      c.is_offered &&
      verdicts.get(c.id) !== "not_again" &&
      c.styling_minutes <= a.stylingMinutes &&
      !c.features.some((f) => a.nevers.includes(f)) &&
      // A cut they've had and kept has already shown their hair can do it.
      (kept(c) ||
        (c.hair_types.includes(a.hairType) &&
          c.thicknesses.includes(a.thickness))),
  );

  // Most important question first. A later one only settles a tie.
  const questions: ((c: Cut) => boolean)[] = [
    kept,
    (c) => !has(c, "avoid", forCowlick),
    (c) => c.features.some((f) => a.likes.includes(f)),
    (c) => !has(c, "avoid", forFace),
    (c) => has(c, "helps", forFace),
  ];

  possible.sort((x, y) => {
    for (const q of questions) {
      const diff = Number(q(y)) - Number(q(x));
      if (diff !== 0) return diff;
    }
    // Still tied: the cut made for less hair is the more specific answer. The
    // id keeps the order the same every time.
    return (
      x.hair_types.length - y.hair_types.length ||
      x.thicknesses.length - y.thicknesses.length ||
      x.id.localeCompare(y.id)
    );
  });
  return possible.slice(0, PICK_COUNT);
}

export function pickCuts(
  cuts: Cut[],
  advice: Advice[],
  answers: Answers,
  history: PastCut[],
): Pick[] {
  const verdicts = latestVerdicts(history);
  const chosen = choose(cuts, advice, answers, verdicts);
  const withoutFace = new Set(
    choose(cuts, advice, { ...answers, faceShapes: [] }, verdicts).map(
      (c) => c.id,
    ),
  );

  return chosen.map((cut): Pick => {
    if (verdicts.get(cut.id) === "keep") {
      return {
        cut,
        reason: "You had this one and kept it.",
        basis: "Worked on you",
        about: "history",
      };
    }
    // Face shape is the reason only when it's what put the cut here.
    // Otherwise the cut is here for the hair, and saying so is the truth.
    const helps =
      !withoutFace.has(cut.id) &&
      advice.find(
        (r) =>
          r.effect === "helps" &&
          r.face_shape_id !== null &&
          answers.faceShapes.includes(r.face_shape_id) &&
          r.feature !== null &&
          cut.features.includes(r.feature),
      );
    if (helps) {
      return {
        cut,
        reason: helps.advice,
        basis: "Barber practice",
        about: { faceShape: helps.face_shape_id! },
      };
    }
    return {
      cut,
      reason: cut.hair_reason,
      basis: "Barber practice",
      about: cut.reason_about,
    };
  });
}

// The barber card's "Avoid" and "Watch for" lists for one cut.
export function barberNotes(
  cut: Cut,
  cuts: Cut[],
  advice: Advice[],
  answers: Answers,
  history: PastCut[],
): { avoid: string[]; watchFor: string[] } {
  const verdicts = latestVerdicts(history);
  // Never warn the barber off something the cut has or the user asked for.
  const wanted = new Set<Feature>([...cut.features, ...answers.likes]);
  const mine = advice.filter(
    (r) =>
      (r.face_shape_id && answers.faceShapes.includes(r.face_shape_id)) ||
      (r.cowlick && answers.cowlicks.includes(r.cowlick)),
  );
  return {
    avoid: [
      cut.avoid,
      ...answers.nevers.map((f) => `${FEATURE_LABEL[f]}. Never for me.`),
      ...cuts
        .filter((c) => verdicts.get(c.id) === "not_again")
        .map((c) => `${c.display_name}. I’ve had it and didn’t like it.`),
      ...mine
        .filter(
          (r) =>
            r.effect === "avoid" &&
            r.feature &&
            !wanted.has(r.feature) &&
            !answers.nevers.includes(r.feature),
        )
        .map((r) => r.advice),
    ],
    watchFor: [
      cut.watch_for,
      ...mine.filter((r) => r.effect === "tell_barber").map((r) => r.advice),
    ],
  };
}
