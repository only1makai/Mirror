import { useId } from "react";
import { DRAWINGS, type Fill, type Shape, type View } from "@/lib/hair/drawings";

const HEAD = {
  front: {
    body: "M48 106V124C44 130 28 132 20 146H100C92 132 76 130 72 124V106Z",
    head: "M30 64C30 40 42 29 60 29C78 29 90 40 90 64C90 92 77 118 60 118C43 118 30 92 30 64Z",
    ears: "M31 66C25 62 23 68 25 74C26 80 29 83 32 81M89 66C95 62 97 68 95 74C94 80 91 83 88 81",
    // Brows, nose and mouth, so it's clear where a fringe ends.
    face: "M41 65Q47 62 53 65M67 65Q73 62 79 65M60 74L58 88H62M53 100Q60 103 67 100",
  },
  side: {
    body: "M60 100V122C56 130 44 134 40 146H106C104 134 94 130 91 120C89 112 89 104 92 96Z",
    head: "M38 52C37 58 37 62 35 67L27 82C27 85 31 85 33 86L31 91L34 94L32 98C34 103 32 110 39 113C50 115 60 108 64 100L92 98C100 86 102 72 101 62C98 40 84 28 66 28C50 28 38 38 38 52Z",
    ears: "M64 80C58 72 62 64 69 66C76 68 74 77 69 80C68 84 65 84 64 80Z",
    face: "M38 65Q42 62 47 64M35 95H41",
  },
};

const CLASS: Record<Fill, string> = {
  full: "cut-hair edged",
  short: "cut-hair short",
  // Filled by a gradient set on the path, which a class would override.
  fade: "",
  taper: "",
};

function Side({ name, view, id }: { name: "front" | "side"; view: View; id: string }) {
  const head = HEAD[name];
  const paint = (shapes: Shape[]) =>
    shapes.map((s) => (
      <path
        key={s.d}
        d={s.d}
        className={CLASS[s.fill]}
        fill={
          s.fill === "fade" || s.fill === "taper"
            ? `url(#${id}-${s.fill})`
            : undefined
        }
      />
    ));
  return (
    <svg viewBox="0 0 120 150" aria-hidden="true">
      <defs>
        {(["fade", "taper"] as const).map((f) => (
          <linearGradient
            key={f}
            id={`${id}-${f}`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="42"
            y2={f === "fade" ? 76 : 104}
          >
            <stop offset="0" className="cut-stop" stopOpacity="0.9" />
            <stop
              offset="1"
              className="cut-stop"
              stopOpacity={f === "fade" ? 0 : 0.2}
            />
          </linearGradient>
        ))}
      </defs>
      {paint(view.behind)}
      <path d={head.body} className="cut-skin" />
      <path d={head.head} className="cut-skin" />
      <path d={head.face} className="cut-line" />
      {paint(view.sides)}
      <path d={head.ears} className="cut-skin" />
      {paint(view.over)}
      {view.lines.map((d) => (
        <path key={d} d={d} className="cut-strand" />
      ))}
    </svg>
  );
}

// What a cut looks like from the front and the side, on a plain head. Nothing at
// all for a cut nobody has drawn yet.
export default function CutDrawing({ id, name }: { id: string; name: string }) {
  const uid = useId();
  const drawing = Object.hasOwn(DRAWINGS, id) ? DRAWINGS[id] : null;
  if (!drawing) return null;
  return (
    <div
      className="cut-drawing"
      role="img"
      aria-label={`Drawing of a ${name.toLowerCase()}, front and side`}
    >
      <Side name="front" view={drawing.front} id={`${uid}f`} />
      <Side name="side" view={drawing.side} id={`${uid}s`} />
    </div>
  );
}
