// Line drawings of the cuts on the hair card, front and side, as SVG paths. They
// show the cut on a plain head, never on the user, and are drawn here from
// scratch so nothing has to be licensed or loaded from another site.
//
// One entry per row in reference_haircuts, by id. A cut the owner adds later has
// no entry and shows without a drawing until someone draws it.
//
// Each view is 120 wide and 150 tall. The front view is centred on x = 60. The
// side view faces left. No imports, so the test can run this file as it is.

type Pt = [number, number];

// How a patch of hair is filled. fade runs out to skin, taper only gets thinner,
// short is close to the head all over.
export type Fill = "full" | "short" | "fade" | "taper";
export type Shape = { d: string; fill: Fill };

export type View = {
  // Behind the head, such as long hair at the back of the neck.
  behind: Shape[];
  // On the head but under the ear.
  sides: Shape[];
  // Over everything.
  over: Shape[];
  // Strands, partings and curls.
  lines: string[];
};
export type Drawing = { front: View; side: View };

const n = (v: number) => Math.round(v * 10) / 10;

// A smooth line through every point.
function smooth(pts: Pt[], closed: boolean): string {
  const at = (i: number) =>
    closed
      ? pts[(i + pts.length) % pts.length]
      : pts[Math.max(0, Math.min(pts.length - 1, i))];
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 0; i < (closed ? pts.length : pts.length - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d +=
      `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ` +
      `${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ` +
      `${n(c[0])} ${n(c[1])}`;
  }
  return closed ? d + "Z" : d;
}

// The same outline made of small bumps, for curls and coils.
function bumpy(pts: Pt[], size: number): string {
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const steps = Math.max(1, Math.round(length / size));
    for (let s = 1; s <= steps; s++) {
      const x = p[0] + ((q[0] - p[0]) * s) / steps;
      const y = p[1] + ((q[1] - p[1]) * s) / steps;
      const r = n((length / steps) * 0.56);
      d += `A${r} ${r} 0 0 1 ${n(x)} ${n(y)}`;
    }
  });
  return d + "Z";
}

const flip = ([x, y]: Pt): Pt => [120 - x, y];
// Left half, bottom to top, completed with its mirror image.
const both = (left: Pt[]): Pt[] => [
  ...left,
  ...left
    .filter(([x]) => x !== 60)
    .reverse()
    .map(flip),
];

const hair = (pts: Pt[], fill: Fill = "full"): Shape => ({
  d: smooth(pts, true),
  fill,
});
const curls = (pts: Pt[], size = 7, fill: Fill = "full"): Shape => ({
  d: bumpy(pts, size),
  fill,
});
const strands = (...lines: Pt[][]) => lines.map((l) => smooth(l, false));
const mirrored = (...lines: Pt[][]) =>
  strands(...lines, ...lines.map((l) => l.map(flip)));

// Small open loops scattered over a patch.
const loops = (size: number, ...at: Pt[]) =>
  at.map(
    ([x, y], i) =>
      `M${n(x - size)} ${n(y)}A${size} ${size} 0 1 ${i % 2} ${n(x)} ${n(y + size)}`,
  );

// Hair beside the face on the front view, w past the side of the head.
function sidesFront(fill: Fill, w = 1): Shape[] {
  const left: Pt[] = [
    [35, 80],
    [31, 78],
    [30 - w, 66],
    [31 - w, 52],
    [38, 38],
    [42, 46],
    [36, 54],
    [35, 66],
  ];
  return [hair(left, fill), hair(left.map(flip), fill)];
}

// Back and sides on the side view, w past the back of the head.
function sidesSide(fill: Fill, w = 1): Shape[] {
  return [
    hair(
      [
        [41, 45],
        [48, 53],
        [54, 62],
        [54, 79],
        [60, 79],
        [61, 66],
        [72, 64],
        [77, 74],
        [77, 88],
        [82, 104],
        [91, 101],
        [97 + w, 82],
        [101 + w, 64],
        [97 + w, 46],
        [80, 36],
        [58, 36],
      ],
      fill,
    ),
  ];
}

const HAIRLINE: Pt[] = [
  [82, 50],
  [74, 44],
  [60, 43],
  [46, 44],
  [38, 50],
];
// The top of the head on the front view: h tall, with any lower edge.
const topFront = (h: number, edge: Pt[] = HAIRLINE, w = 1): Pt[] => [
  ...both([
    [31 - w, 52],
    [34 - w, 40 - h / 3],
    [45, 31 - h],
    [60, 28 - h],
  ]),
  ...edge,
];
// The top on the side view: front is the height at the forehead, back at the crown.
const topSide = (front: number, back: number, edge: Pt[] = []): Pt[] => [
  [37, 49],
  [38, 42 - front],
  [50, 32 - front],
  [68, 27 - (front + back) / 2],
  [86, 33 - back],
  [98, 48],
  [88, 50],
  [68, 48],
  [50, 50],
  ...edge,
];

const fringeFront = (y: number): Pt[] => [
  [86, y - 4],
  [78, y],
  [60, y + 1],
  [42, y],
  [34, y - 4],
];
// Hair that comes forward over the forehead, seen from the side.
const fringeSide = (y: number, h: number): Pt[] => [
  [35, y],
  [33, y - 9],
  [38, 41 - h],
  [50, 31 - h],
  [68, 27 - h],
  [86, 32 - h],
  [98, 48],
  [86, 51],
  [66, 50],
  [50, 54],
  [44, y - 1],
];

const view = (v: Partial<View>): View => ({
  behind: [],
  sides: [],
  over: [],
  lines: [],
  ...v,
});

export const DRAWINGS: Record<string, Drawing> = {
  buzz_cut: {
    front: view({
      sides: sidesFront("short", 0),
      over: [hair(topFront(0, HAIRLINE, 0), "short")],
    }),
    side: view({
      sides: sidesSide("short", 0),
      over: [hair(topSide(0, 0), "short")],
    }),
  },

  crew_cut: {
    front: view({
      sides: sidesFront("taper"),
      over: [hair(topFront(5))],
      lines: strands([[46, 40], [48, 32]], [[55, 40], [56, 29]], [[65, 40], [64, 29]], [[74, 40], [72, 32]]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [hair(topSide(6, 1))],
      lines: strands([[44, 44], [44, 35]], [[53, 43], [55, 32]], [[64, 42], [67, 30]]),
    }),
  },

  caesar_cut: {
    front: view({
      sides: sidesFront("taper"),
      over: [hair(topFront(3, fringeFront(50)))],
      lines: strands([[44, 36], [43, 47]], [[52, 33], [51, 48]], [[60, 32], [60, 48]], [[68, 33], [69, 48]], [[76, 36], [77, 47]]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [hair(fringeSide(53, 2))],
      lines: strands([[60, 34], [40, 47]], [[72, 36], [50, 47]], [[84, 40], [64, 46]]),
    }),
  },

  blunt_crop: {
    front: view({
      sides: sidesFront("taper"),
      over: [
        {
          d: "M30 54C29 36 42 25 60 25C78 25 91 36 90 54L86 57L34 57Z",
          fill: "full",
        },
      ],
      lines: strands([[45, 34], [43, 54]], [[60, 30], [60, 54]], [[75, 34], [77, 54]]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [
        {
          d: "M34 60L33 48C36 32 50 25 68 25C86 25 96 36 98 48C88 52 72 50 56 51L46 60Z",
          fill: "full",
        },
      ],
      lines: strands([[62, 32], [40, 54]], [[76, 35], [54, 47]]),
    }),
  },

  choppy_crop: {
    front: view({
      sides: sidesFront("fade"),
      over: [
        {
          d: "M31 52L29 42L35 38L36 30L44 30L48 23L55 26L62 21L68 26L76 25L79 32L86 34L86 41L91 45L89 53L83 50L79 58L74 50L68 59L62 51L56 59L51 51L45 57L41 50L36 55Z",
          fill: "full",
        },
      ],
      lines: strands([[44, 36], [47, 46]], [[56, 32], [53, 46]], [[66, 32], [68, 46]], [[78, 38], [75, 47]]),
    }),
    side: view({
      sides: sidesSide("fade"),
      over: [
        {
          d: "M33 58L32 47L37 44L38 34L47 34L51 25L59 28L67 21L73 27L82 25L85 33L93 35L98 48L86 51L70 48L56 52L50 50L45 57L41 51Z",
          fill: "full",
        },
      ],
      lines: strands([[50, 34], [44, 46]], [[62, 32], [58, 44]], [[76, 33], [73, 44]]),
    }),
  },

  side_part: {
    front: view({
      sides: sidesFront("taper"),
      over: [
        hair([[29, 53], [30, 36], [40, 24], [58, 19], [74, 25], [77, 32], [75, 44], [62, 40], [48, 44], [37, 53]]),
        hair([[76, 44], [78, 32], [87, 37], [91, 52], [84, 52]]),
      ],
      lines: strands([[73, 32], [54, 28], [38, 38]], [[73, 38], [56, 34], [40, 46]]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [hair(topSide(9, 1))],
      lines: strands([[40, 40], [54, 30], [74, 30], [90, 38]], [[42, 46], [56, 38], [74, 37], [92, 45]]),
    }),
  },

  textured_quiff: {
    front: view({
      sides: sidesFront("taper"),
      over: [
        {
          d: "M30 52C29 42 31 34 32 26L39 24L41 14L50 15L56 8L63 13L72 9L76 17L84 18L85 27L90 34C91 40 91 46 90 52C84 46 74 43 60 43C46 43 36 46 30 52Z",
          fill: "full",
        },
      ],
      lines: strands([[42, 42], [40, 30], [46, 20]], [[54, 40], [53, 28], [58, 16]], [[66, 40], [68, 28], [66, 18]], [[78, 42], [79, 32], [76, 23]]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [
        {
          d: "M38 49C33 40 28 30 30 19L38 17L43 9L51 15L59 13L63 20L73 21L78 27L88 31C94 36 97 42 98 48C86 51 66 47 50 50Z",
          fill: "full",
        },
      ],
      lines: strands([[42, 46], [36, 32], [40, 20]], [[52, 46], [46, 32], [53, 21]], [[66, 44], [60, 34], [68, 27]]),
    }),
  },

  scissor_cut: {
    front: view({
      sides: sidesFront("full", 5),
      over: [hair([[25, 58], [27, 40], [39, 24], [60, 18], [81, 24], [93, 40], [95, 58], [86, 52], [76, 48], [62, 40], [48, 46], [35, 54]])],
      lines: strands([[66, 26], [48, 32], [35, 48]], [[66, 26], [80, 34], [88, 48]], [[62, 33], [50, 38], [42, 46]]),
    }),
    side: view({
      sides: sidesSide("full", 4),
      over: [hair(topSide(9, 6, [[42, 54]]))],
      lines: strands([[44, 40], [62, 30], [84, 34], [100, 54]], [[50, 50], [66, 44], [84, 48], [96, 66]], [[82, 66], [90, 76], [90, 92]]),
    }),
  },

  curtains: {
    front: view({
      sides: sidesFront("full", 3),
      over: [
        hair([[60, 24], [46, 19], [31, 28], [24, 48], [25, 70], [31, 86], [36, 84], [35, 70], [42, 56], [54, 42]]),
        hair([[60, 24], [74, 19], [89, 28], [96, 48], [95, 70], [89, 86], [84, 84], [85, 70], [78, 56], [66, 42]]),
      ],
      lines: mirrored([[57, 28], [40, 38], [31, 58], [31, 76]], [[57, 34], [44, 46], [36, 62]]),
    }),
    side: view({
      sides: sidesSide("full", 3),
      over: [hair([[42, 42], [54, 25], [74, 20], [94, 30], [102, 50], [94, 62], [76, 58], [62, 66], [56, 84], [48, 88], [43, 78], [44, 60]])],
      lines: strands([[58, 28], [50, 48], [50, 80]], [[70, 26], [60, 46], [55, 74]], [[82, 27], [82, 46], [96, 58]]),
    }),
  },

  middle_part_weighted: {
    front: view({
      sides: sidesFront("taper"),
      over: [
        hair([[60, 26], [46, 22], [33, 30], [27, 46], [27, 64], [31, 78], [36, 74], [37, 60], [44, 48], [55, 38]]),
        hair([[60, 26], [74, 22], [87, 30], [93, 46], [93, 64], [89, 78], [84, 74], [83, 60], [76, 48], [65, 38]]),
      ],
      lines: mirrored([[57, 30], [42, 38], [33, 54], [32, 70]]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [hair([[42, 42], [54, 27], [74, 22], [92, 32], [99, 50], [88, 56], [72, 54], [60, 60], [54, 76], [47, 78], [43, 66]])],
      lines: strands([[58, 30], [50, 46], [49, 70]], [[70, 28], [62, 42], [57, 58]], [[82, 30], [84, 42], [92, 50]]),
    }),
  },

  swept_back: {
    front: view({
      behind: [hair(both([[34, 100], [24, 84], [24, 50], [38, 26], [60, 18]]))],
      sides: sidesFront("full", 4),
      over: [hair([...both([[27, 56], [28, 38], [42, 22], [60, 17]]), [82, 50], [74, 42], [60, 39], [46, 42], [38, 50]])],
      lines: strands([[44, 41], [42, 32], [46, 23]], [[52, 38], [51, 28], [53, 20]], [[60, 37], [60, 19]], [[68, 38], [69, 28], [67, 20]], [[76, 41], [78, 32], [74, 23]]),
    }),
    side: view({
      sides: sidesSide("full", 3),
      over: [hair([[38, 48], [40, 34], [54, 22], [76, 18], [96, 28], [106, 48], [107, 72], [104, 94], [97, 106], [86, 104], [80, 88], [80, 70], [68, 62], [54, 60], [46, 54]])],
      lines: strands([[42, 44], [60, 32], [84, 34], [100, 58], [100, 90]], [[48, 52], [66, 44], [84, 50], [93, 72], [92, 98]], [[46, 36], [66, 25], [90, 32], [103, 54]]),
    }),
  },

  wavy_top: {
    front: view({
      sides: sidesFront("fade"),
      over: [hair([[29, 53], [28, 43], [33, 36], [34, 27], [43, 25], [50, 17], [60, 20], [70, 16], [78, 23], [86, 27], [87, 37], [92, 44], [90, 53], [80, 46], [70, 50], [60, 44], [48, 49], [38, 46]])],
      lines: strands([[38, 42], [42, 35], [40, 30], [46, 25]], [[50, 43], [54, 35], [50, 29], [56, 23]], [[64, 42], [68, 34], [64, 28], [70, 22]], [[78, 44], [81, 37], [77, 32], [81, 28]]),
    }),
    side: view({
      sides: sidesSide("fade"),
      over: [hair([[35, 50], [34, 40], [38, 33], [40, 24], [50, 23], [57, 16], [66, 20], [76, 18], [82, 26], [91, 29], [93, 38], [98, 47], [86, 50], [74, 46], [62, 50], [48, 48]])],
      lines: strands([[42, 45], [46, 37], [43, 31], [50, 26]], [[56, 45], [60, 36], [56, 29], [63, 23]], [[72, 43], [76, 35], [72, 30], [78, 25]], [[86, 46], [88, 40], [85, 35]]),
    }),
  },

  wavy_flow: {
    front: view({
      behind: [hair(both([[38, 116], [24, 108], [20, 88], [22, 60], [32, 32], [60, 18]]))],
      over: [
        hair([[60, 25], [46, 18], [30, 28], [23, 46], [26, 60], [20, 74], [25, 88], [21, 102], [30, 110], [35, 100], [32, 88], [37, 76], [34, 64], [42, 52], [54, 40]]),
        hair([[62, 25], [76, 18], [90, 28], [97, 46], [94, 60], [100, 74], [95, 88], [99, 102], [90, 110], [85, 100], [88, 88], [83, 76], [86, 64], [78, 52], [66, 40]]),
      ],
      lines: mirrored([[56, 28], [38, 38], [31, 54], [32, 66], [26, 78], [30, 92], [26, 104]]),
    }),
    side: view({
      over: [hair([[42, 42], [54, 24], [76, 18], [98, 30], [107, 52], [104, 68], [110, 84], [105, 100], [108, 112], [96, 117], [84, 112], [72, 114], [64, 104], [60, 92], [54, 84], [56, 70], [48, 60]])],
      lines: strands([[58, 28], [54, 46], [62, 62], [58, 78]], [[72, 25], [70, 46], [78, 64], [72, 84], [78, 104]], [[86, 27], [90, 48], [98, 66], [92, 86], [97, 108]]),
    }),
  },

  short_curls_fade: {
    front: view({
      sides: sidesFront("fade"),
      over: [curls(topFront(6), 6)],
      lines: loops(2.4, [44, 36], [54, 32], [64, 33], [75, 37], [50, 41], [69, 41]),
    }),
    side: view({
      sides: sidesSide("fade"),
      over: [curls(topSide(6, 5), 6)],
      lines: loops(2.4, [46, 38], [56, 32], [68, 30], [80, 34], [90, 42], [62, 42], [76, 43]),
    }),
  },

  curly_taper: {
    front: view({
      sides: sidesFront("taper"),
      over: [curls(topFront(14, [[84, 50], [74, 47], [60, 46], [46, 47], [36, 50]], 3), 9)],
      lines: loops(3.6, [42, 34], [52, 24], [64, 23], [76, 30], [56, 36], [69, 38], [84, 42], [40, 45]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [curls(topSide(14, 9), 9)],
      lines: loops(3.6, [44, 36], [52, 25], [66, 20], [80, 26], [92, 38], [60, 37], [76, 39]),
    }),
  },

  curly_fringe: {
    front: view({
      sides: sidesFront("taper"),
      over: [curls(topFront(12, [[86, 54], [74, 58], [60, 59], [46, 58], [34, 54]], 3), 9)],
      lines: loops(3.6, [42, 36], [52, 26], [64, 25], [76, 32], [46, 50], [57, 41], [68, 50], [82, 47]),
    }),
    side: view({
      sides: sidesSide("taper"),
      over: [curls([[34, 60], [30, 48], [36, 32], [50, 20], [68, 16], [86, 23], [99, 47], [84, 50], [64, 50], [50, 56], [44, 62]], 9)],
      lines: loops(3.6, [42, 52], [42, 38], [54, 28], [68, 24], [82, 30], [92, 41], [60, 41], [76, 41]),
    }),
  },

  curly_scissor_cut: {
    front: view({
      behind: [curls(both([[34, 92], [20, 82], [16, 60], [22, 36], [38, 20], [60, 14]]), 9)],
      over: [curls([...both([[30, 80], [18, 72], [17, 54], [24, 34], [40, 19], [60, 14]]), [86, 62], [78, 48], [60, 44], [42, 48], [34, 62]], 9)],
      lines: loops(3.6, [28, 44], [38, 31], [52, 23], [68, 23], [82, 31], [92, 44], [28, 62], [94, 62], [48, 38], [74, 38]),
    }),
    side: view({
      over: [curls([[38, 52], [36, 38], [46, 22], [66, 13], [90, 18], [107, 36], [112, 60], [106, 84], [94, 102], [82, 98], [78, 84], [62, 84], [54, 78], [52, 62]], 9)],
      lines: loops(3.6, [48, 36], [62, 25], [78, 23], [94, 33], [102, 50], [102, 68], [94, 86], [62, 44], [80, 44], [64, 66], [84, 66]),
    }),
  },

  long_curls: {
    front: view({
      behind: [curls(both([[40, 132], [18, 126], [12, 98], [14, 64], [24, 32], [60, 14]]), 10)],
      over: [
        curls([[62, 24], [58, 12], [42, 13], [26, 28], [16, 52], [13, 80], [15, 108], [22, 128], [34, 126], [36, 106], [32, 84], [35, 62], [46, 46]], 10),
        curls([[62, 20], [74, 46], [85, 62], [88, 84], [84, 106], [86, 126], [98, 128], [105, 108], [107, 80], [104, 52], [94, 28], [78, 13], [61, 12]], 10),
      ],
      lines: loops(4, [42, 30], [30, 46], [26, 64], [24, 82], [26, 100], [28, 116], [80, 30], [92, 46], [96, 64], [98, 82], [96, 100], [94, 116]),
    }),
    side: view({
      over: [curls([[40, 48], [42, 30], [58, 16], [82, 14], [102, 28], [112, 54], [114, 84], [112, 112], [104, 130], [84, 132], [68, 126], [62, 106], [58, 88], [52, 68]], 10)],
      lines: loops(4, [54, 34], [70, 26], [88, 28], [102, 46], [66, 48], [84, 48], [66, 72], [84, 70], [104, 72], [74, 94], [92, 94], [104, 108], [78, 116], [94, 120]),
    }),
  },

  low_cut_line_up: {
    front: view({
      sides: sidesFront("short", 0),
      over: [
        {
          d: "M31 54C30 38 42 28 60 28C78 28 90 38 89 54L84 54L82 45L38 45L36 54Z",
          fill: "short",
        },
      ],
      lines: ["M36 54L38 45L82 45L84 54"],
    }),
    side: view({
      sides: sidesSide("short", 0),
      over: [hair(topSide(0, 0), "short")],
      lines: ["M40 45L49 52L53 62L53 79"],
    }),
  },

  high_top_fade: {
    front: view({
      sides: sidesFront("fade", 0),
      over: [curls([[33, 48], [31, 30], [32, 10], [46, 7], [74, 7], [88, 10], [89, 30], [87, 48], [74, 45], [46, 45]], 4)],
      lines: loops(1.5, [42, 18], [54, 15], [66, 18], [78, 15], [44, 30], [58, 28], [70, 31], [81, 29], [50, 39], [64, 39], [77, 40]),
    }),
    side: view({
      sides: sidesSide("fade", 0),
      over: [curls([[38, 47], [35, 28], [37, 9], [56, 6], [78, 8], [94, 14], [97, 32], [97, 46], [80, 48], [58, 47]], 4)],
      lines: loops(1.5, [46, 18], [58, 15], [71, 17], [84, 20], [47, 31], [60, 28], [74, 30], [88, 32], [54, 40], [68, 40], [82, 41]),
    }),
  },

  short_afro_taper: {
    front: view({
      sides: sidesFront("taper", 0),
      over: [curls([...both([[30, 58], [22, 50], [20, 38], [25, 25], [34, 15], [47, 9], [60, 7]]), [80, 48], [60, 45], [40, 48]], 4)],
      lines: loops(1.5, [34, 36], [44, 24], [58, 18], [72, 22], [84, 32], [50, 34], [66, 33], [30, 48], [92, 47], [78, 42], [42, 43], [58, 41]),
    }),
    side: view({
      sides: sidesSide("taper", 0),
      over: [curls([[37, 48], [32, 40], [33, 28], [40, 17], [51, 10], [66, 7], [81, 9], [94, 16], [104, 28], [108, 42], [106, 55], [100, 64], [88, 60], [72, 55], [54, 56]], 4)],
      lines: loops(1.5, [44, 32], [54, 21], [68, 17], [84, 21], [96, 34], [60, 33], [76, 32], [88, 44], [52, 45], [70, 46], [99, 50]),
    }),
  },

  sponge_twists: {
    front: view({
      sides: sidesFront("taper", 0),
      over: [
        hair(topFront(1)),
        ...([[36, 38], [42, 28], [50, 22], [60, 20], [70, 22], [78, 28], [84, 38]] as Pt[]).map(
          ([x, y]): Shape => {
            const lean = (x - 60) / 6;
            return hair([[x - 4, y + 10], [x - 3 + lean, y - 5], [x + lean * 1.4, y - 9], [x + 3 + lean, y - 5], [x + 4, y + 10]]);
          },
        ),
      ],
      lines: strands([[33, 38], [38, 35]], [[39, 27], [44, 25]], [[48, 20], [53, 18]], [[58, 17], [63, 15]], [[68, 19], [73, 19]], [[77, 25], [82, 26]], [[83, 35], [88, 37]], [[46, 38], [51, 35]], [[57, 34], [62, 31]], [[68, 37], [73, 35]]),
    }),
    side: view({
      sides: sidesSide("taper", 0),
      over: [
        hair(topSide(1, 1)),
        ...([[42, 37], [50, 28], [60, 23], [71, 22], [82, 26], [91, 34]] as Pt[]).map(
          ([x, y]): Shape => {
            const lean = (x - 66) / 6;
            return hair([[x - 5, y + 10], [x - 3 + lean, y - 5], [x + lean * 1.4, y - 9], [x + 3 + lean, y - 5], [x + 5, y + 10]]);
          },
        ),
      ],
      lines: strands([[38, 34], [43, 32]], [[46, 25], [51, 23]], [[57, 20], [62, 18]], [[69, 19], [74, 18]], [[81, 23], [86, 23]], [[91, 31], [96, 32]], [[52, 40], [57, 37]], [[65, 38], [70, 35]], [[79, 40], [84, 38]]),
    }),
  },

  two_strand_twists: twists(),
};

// Ropes of hair hanging from a parting, each with the marks of its two strands.
function twists(): Drawing {
  const rope = (from: Pt, bend: Pt, to: Pt): { shape: Shape; marks: Pt[][] } => {
    const at = (t: number): Pt => [
      (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * bend[0] + t * t * to[0],
      (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * bend[1] + t * t * to[1],
    ];
    const steps = [0, 0.25, 0.5, 0.75, 1].map(at);
    const w = 3.6;
    return {
      shape: hair([
        ...steps.map(([x, y]): Pt => [x - w, y]),
        [to[0], to[1] + 4],
        ...steps.reverse().map(([x, y]): Pt => [x + w, y]),
      ]),
      marks: [0.2, 0.36, 0.52, 0.68, 0.84, 0.98].map((t) => {
        const [x, y] = at(t);
        return [
          [x - w, y + 2],
          [x + w, y - 2],
        ];
      }),
    };
  };
  const left = [
    rope([54, 27], [30, 30], [38, 62]),
    rope([50, 26], [24, 34], [30, 82]),
    rope([46, 26], [18, 40], [23, 90]),
  ];
  const right = [
    rope([66, 27], [90, 30], [82, 62]),
    rope([70, 26], [96, 34], [90, 82]),
    rope([74, 26], [102, 40], [97, 90]),
  ];
  const side = [
    rope([48, 38], [44, 52], [47, 78]),
    rope([56, 34], [50, 54], [56, 88]),
    rope([64, 31], [60, 58], [65, 94]),
    rope([72, 30], [72, 58], [74, 98]),
    rope([80, 31], [84, 58], [83, 100]),
    rope([87, 34], [96, 58], [92, 100]),
    rope([93, 39], [106, 60], [101, 96]),
  ];
  const lines = (ropes: { marks: Pt[][] }[]) =>
    strands(...ropes.flatMap((r) => r.marks));
  return {
    front: view({
      over: [hair(topFront(5)), ...[...left, ...right].map((r) => r.shape)],
      lines: [...lines([...left, ...right]), ...strands([[60, 24], [60, 42]])],
    }),
    side: view({
      over: [hair(topSide(4, 4)), ...side.map((r) => r.shape)],
      lines: lines(side),
    }),
  };
}
