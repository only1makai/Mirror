import type { Verdict } from "@/lib/hair/pick";

// Chooses the styles on the facial hair card. Plain rules over the rows in
// reference_beard_styles and reference_beard_advice: no model, no randomness,
// so the same answers always give the same picks.
//
// Nothing here is a score. As in hair/pick.ts, styles are ruled out by yes/no
// questions and put in order by more of them, one at a time. Don't add those
// up, weight them or show the order as a rank.
//
// Only type imports, so scripts/beard-picks.test.mjs can run this file as is.

// The CHECK constraints in 0008_look_cards.sql hold the same lists.
export type Coverage = "even" | "patchy_cheeks" | "chin_moustache" | "thin";
export type BeardFeature =
  | "clean_shaven"
  | "moustache"
  | "longer_chin"
  | "fuller_cheeks";
export type BeardNever = Exclude<BeardFeature, "fuller_cheeks">;

export type BeardStyle = {
  id: string;
  display_name: string;
  coverages: Coverage[];
  weekly_trims: number;
  features: BeardFeature[];
  reason: string;
  how: string;
  upkeep: string;
  basis: string;
  source_url: string;
  is_offered: boolean;
};

export type BeardAdvice = {
  face_shape_id: string;
  effect: "helps" | "avoid";
  feature: BeardFeature;
  advice: string;
  source_url: string;
};

export type BeardAnswers = {
  coverage: Coverage;
  weeklyTrims: number;
  nevers: BeardNever[];
  // None for "not sure", two when the user is between two shapes.
  faceShapes: string[];
};

export type BeardPick = {
  style: BeardStyle;
  reason: string;
  basis: string;
  // Null when the reason is the user's own history.
  source_url: string | null;
};

export const BEARD_PICK_COUNT = 3;

function choose(
  styles: BeardStyle[],
  advice: BeardAdvice[],
  a: BeardAnswers,
  verdicts: Map<string, Verdict>,
): BeardStyle[] {
  const kept = (s: BeardStyle) => verdicts.get(s.id) === "keep";
  const forFace = advice.filter((r) => a.faceShapes.includes(r.face_shape_id));
  const has = (s: BeardStyle, effect: BeardAdvice["effect"]) =>
    forFace.some((r) => r.effect === effect && s.features.includes(r.feature));

  const possible = styles.filter(
    (s) =>
      s.is_offered &&
      verdicts.get(s.id) !== "not_again" &&
      s.weekly_trims <= a.weeklyTrims &&
      !s.features.some((f) => a.nevers.some((n) => n === f)) &&
      // One they've worn and kept has already shown their beard can do it.
      (kept(s) || s.coverages.includes(a.coverage)),
  );

  // Most important question first. A later one only settles a tie.
  const questions: ((s: BeardStyle) => boolean)[] = [
    kept,
    (s) => !has(s, "avoid"),
    (s) => has(s, "helps"),
  ];

  possible.sort((x, y) => {
    for (const q of questions) {
      const diff = Number(q(y)) - Number(q(x));
      if (diff !== 0) return diff;
    }
    // Still tied: the style made for fewer kinds of growth is the more
    // specific answer, then the one with fewer parts to keep up. The id keeps
    // the order the same every time.
    return (
      x.coverages.length - y.coverages.length ||
      x.features.length - y.features.length ||
      x.id.localeCompare(y.id)
    );
  });
  return possible.slice(0, BEARD_PICK_COUNT);
}

export function pickBeards(
  styles: BeardStyle[],
  advice: BeardAdvice[],
  answers: BeardAnswers,
  verdicts: Map<string, Verdict>,
): BeardPick[] {
  const withoutFace = new Set(
    choose(styles, advice, { ...answers, faceShapes: [] }, verdicts).map(
      (s) => s.id,
    ),
  );

  return choose(styles, advice, answers, verdicts).map((style): BeardPick => {
    if (verdicts.get(style.id) === "keep") {
      return {
        style,
        reason: "You tried this one and kept it.",
        basis: "Worked on you",
        source_url: null,
      };
    }
    // Face shape is the reason only when it's what put the style here.
    const helps =
      !withoutFace.has(style.id) &&
      advice.find(
        (r) =>
          r.effect === "helps" &&
          answers.faceShapes.includes(r.face_shape_id) &&
          style.features.includes(r.feature),
      );
    return helps
      ? {
          style,
          reason: helps.advice,
          basis: "Barber practice",
          source_url: helps.source_url,
        }
      : {
          style,
          reason: style.reason,
          basis: style.basis,
          source_url: style.source_url,
        };
  });
}
