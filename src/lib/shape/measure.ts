// Turns the points found on a front photo into plain proportions, and says
// when a frame isn't good enough to measure.
//
// This is the one narrow exception to the no-ratios rule: proportions sort a
// face into a shape, and are shown as plain facts. Nothing here compares them
// with an ideal, rates them or ranks them. An edit that does is wrong.

export type Point = { x: number; y: number };

// Where each mark sits in MediaPipe's 478-point face mesh. "Left" is the left
// of the picture.
const MESH = {
  foreheadTop: 10,
  chin: 152,
  cheekLeft: 234,
  cheekRight: 454,
  templeLeft: 21,
  templeRight: 251,
  jawLeft: 172,
  jawRight: 397,
} as const;

export const MARKS = [
  "hairline",
  "chin",
  "cheekLeft",
  "cheekRight",
  "templeLeft",
  "templeRight",
  "jawLeft",
  "jawRight",
] as const;
export type Mark = (typeof MARKS)[number];
export type Marks = Record<Mark, Point>;

// The marks the user can move. A photo reads these three worst.
export const MOVABLE = ["hairline", "jawLeft", "jawRight"] as const;
export type Movable = (typeof MOVABLE)[number];

// The mesh stops partway up the forehead. Across 242 photos marked by hand,
// the hairline sat this much further from the chin (middle value; most fell
// between 1.11 and 1.20). It is only a starting place for the user to correct.
const HAIRLINE_STRETCH = 1.16;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function findMarks(mesh: Point[]): Marks {
  const chin = mesh[MESH.chin];
  const top = mesh[MESH.foreheadTop];
  return {
    hairline: {
      x: chin.x + (top.x - chin.x) * HAIRLINE_STRETCH,
      y: chin.y + (top.y - chin.y) * HAIRLINE_STRETCH,
    },
    chin,
    cheekLeft: mesh[MESH.cheekLeft],
    cheekRight: mesh[MESH.cheekRight],
    templeLeft: mesh[MESH.templeLeft],
    templeRight: mesh[MESH.templeRight],
    jawLeft: mesh[MESH.jawLeft],
    jawRight: mesh[MESH.jawRight],
  };
}

// Each is a share of the width across the cheekbones, so it doesn't depend on
// how big the face is in the picture. Never millimetres: a photo has no scale.
export type Proportions = { length: number; forehead: number; jaw: number };

export function proportionsOf(m: Marks): Proportions {
  const cheeks = gap(m.cheekLeft, m.cheekRight);
  return {
    length: gap(m.hairline, m.chin) / cheeks,
    forehead: gap(m.templeLeft, m.templeRight) / cheeks,
    jaw: gap(m.jawLeft, m.jawRight) / cheeks,
  };
}

// How far the user moved each mark, measured along and across the face in
// cheekbone widths, so a correction on one photo fits the others too.
export type Moves = Partial<Record<Movable, Point>>;

function across(m: Marks): Point {
  const cheeks = gap(m.cheekLeft, m.cheekRight);
  return {
    x: (m.cheekRight.x - m.cheekLeft.x) / cheeks,
    y: (m.cheekRight.y - m.cheekLeft.y) / cheeks,
  };
}

export function moveBetween(m: Marks, from: Point, to: Point): Point {
  const cheeks = gap(m.cheekLeft, m.cheekRight);
  const a = across(m);
  const dx = (to.x - from.x) / cheeks;
  const dy = (to.y - from.y) / cheeks;
  return { x: dx * a.x + dy * a.y, y: dy * a.x - dx * a.y };
}

export function applyMoves(m: Marks, moves: Moves): Marks {
  const cheeks = gap(m.cheekLeft, m.cheekRight);
  const a = across(m);
  const out = { ...m };
  for (const mark of MOVABLE) {
    const v = moves[mark];
    if (!v) continue;
    out[mark] = {
      x: m[mark].x + (v.x * a.x - v.y * a.y) * cheeks,
      y: m[mark].y + (v.x * a.y + v.y * a.x) * cheeks,
    };
  }
  return out;
}

export function middle(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const half = Math.floor(s.length / 2);
  return s.length % 2 ? s[half] : (s[half - 1] + s[half]) / 2;
}

export function middleOf(all: Proportions[]): Proportions {
  return {
    length: middle(all.map((p) => p.length)),
    forehead: middle(all.map((p) => p.forehead)),
    jaw: middle(all.map((p) => p.jaw)),
  };
}

// What the camera sees in one frame.
export type Look = {
  mesh: Point[];
  // Degrees away from facing the camera: side to side, then up and down.
  turn: number;
  nod: number;
  smile: number;
  mouthOpen: number;
  // How far the face is from the middle of the picture, side to side, as a
  // share of its width.
  aside: number;
  // A rough guess in centimetres, from how big the face is in the picture.
  distance: number;
};

// Up close, a camera stretches the middle of the face. In one person's photos
// the length read 7% longer at 15 cm than at 60 cm, more than separates most
// people. Past about a metre, little of that is left.
export const NEAREST = 100;
// Wide phone cameras stretch whatever is near the edge.
const MAX_ASIDE = 0.25;
const MAX_TURN = 6;
const MAX_NOD = 12;
const MAX_SMILE = 0.35;
const MAX_MOUTH_OPEN = 0.15;
// The turn that counts as having looked away between two photos.
export const LOOKED_AWAY = 15;

export type Problem = "aside" | "close" | "turned" | "nodding" | "smiling" | "mouth";

export function problemWith(look: Look): Problem | null {
  if (Math.abs(look.aside) > MAX_ASIDE) return "aside";
  if (look.distance < NEAREST) return "close";
  if (Math.abs(look.turn) > MAX_TURN) return "turned";
  if (Math.abs(look.nod) > MAX_NOD) return "nodding";
  if (look.smile > MAX_SMILE) return "smiling";
  if (look.mouthOpen > MAX_MOUTH_OPEN) return "mouth";
  return null;
}
