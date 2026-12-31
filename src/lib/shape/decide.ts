import {
  applyMoves,
  middleOf,
  proportionsOf,
  type Marks,
  type Moves,
  type Proportions,
} from "@/lib/shape/measure";

// Sorts proportions into one of the six shapes in reference_face_shapes.
//
// The cut-offs come from 242 photos of adults with the hairline, cheekbones
// and jaw marked by hand. The textbook ones don't fit real faces: "long" is
// usually given as more than 1.6 times the width, and almost none of the 242
// reached that. So these mark off the ends of the range people actually have.
// They sort, they don't judge: no shape is better than another.

export const SHAPES = [
  "oval",
  "round",
  "square",
  "heart",
  "diamond",
  "oblong",
] as const;
export type Shape = (typeof SHAPES)[number];

const LONG = 1.49;
const SHORT = 1.33;
const WIDE_FOREHEAD = 1.33; // against the jaw
const NARROW_FOREHEAD = 0.955; // against the cheekbones
const NARROW_JAW = 0.77; // against the cheekbones

// A face within this of a cut-off could
// go either way, so it gets a second shape instead of a false certainty.
const SLACK = { length: 0.02, forehead: 0.015, jaw: 0.02, foreheadToJaw: 0.035 };

// Round and square differ only in the corner of the jaw, and photos read that
// badly, so the user is asked instead.
export type JawCorner = "curve" | "corner";
type Outline = "oval" | "short" | "heart" | "diamond" | "oblong";

// How far past each cut-off a face is, in units of slack. Below zero means it
// isn't that shape.
function past(p: Proportions): [Outline, number][] {
  return [
    ["oblong", (p.length - LONG) / SLACK.length],
    ["short", (SHORT - p.length) / SLACK.length],
    ["heart", (p.forehead / p.jaw - WIDE_FOREHEAD) / SLACK.foreheadToJaw],
    [
      "diamond",
      Math.min(
        (NARROW_FOREHEAD - p.forehead) / SLACK.forehead,
        (NARROW_JAW - p.jaw) / SLACK.jaw,
      ),
    ],
  ];
}

function outlinesOf(p: Proportions): [Outline, Outline | null] {
  const [first, next] = past(p).sort((a, b) => b[1] - a[1]);
  // Oval is what's left when nothing stands out.
  if (first[1] <= 0) return ["oval", first[1] > -1 ? first[0] : null];
  if (next[1] > 0) return [first[0], next[0]];
  return [first[0], first[1] < 1 ? "oval" : null];
}

export type Decision = {
  proportions: Proportions;
  // Null until the jaw question is answered, when the answer depends on it.
  shapes: { first: Shape; second: Shape | null } | null;
  asksJaw: boolean;
  // How many of the photos gave the first shape on their own.
  agreed: number;
  photos: number;
};

export function decide(
  photos: Marks[],
  moves: Moves,
  jaw: JawCorner | null,
): Decision {
  const all = photos.map((m) => proportionsOf(applyMoves(m, moves)));
  const proportions = middleOf(all);
  const [first, second] = outlinesOf(proportions);
  const asksJaw = first === "short" || second === "short";
  const name = (o: Outline): Shape =>
    o === "short" ? (jaw === "corner" ? "square" : "round") : o;
  return {
    proportions,
    shapes:
      asksJaw && !jaw
        ? null
        : { first: name(first), second: second && name(second) },
    asksJaw,
    agreed: all.filter((p) => outlinesOf(p)[0] === first).length,
    photos: all.length,
  };
}
