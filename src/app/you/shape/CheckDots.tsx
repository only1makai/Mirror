"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import {
  MARKS,
  MOVABLE,
  applyMoves,
  moveBetween,
  type Marks,
  type Movable,
  type Moves,
  type Point,
} from "@/lib/shape/measure";

// A photo cut down to the face, with the marks in its own pixels. It lives in
// the page's memory only.
export type Shot = { picture: HTMLCanvasElement; marks: Marks };

const WIDTH = 720;
const HEIGHT = 960;
// How many face lengths tall the cut-out is, to leave room above the hairline.
const ROOM = 1.7;

export function cutOut(from: HTMLCanvasElement, marks: Marks): Shot {
  const { hairline, chin } = marks;
  const length = Math.hypot(hairline.x - chin.x, hairline.y - chin.y);
  const scale = HEIGHT / (length * ROOM);
  const left = (hairline.x + chin.x) / 2 - WIDTH / scale / 2;
  const top = (hairline.y + chin.y) / 2 - HEIGHT / scale / 2;

  const picture = document.createElement("canvas");
  picture.width = WIDTH;
  picture.height = HEIGHT;
  const ctx = picture.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.scale(scale, scale);
  ctx.drawImage(from, -left, -top);

  const moved = { ...marks };
  for (const m of MARKS) {
    moved[m] = { x: (marks[m].x - left) * scale, y: (marks[m].y - top) * scale };
  }
  return { picture, marks: moved };
}

const LABEL: Record<Movable, string> = {
  hairline: "Hairline",
  jawLeft: "Jaw corner on the left",
  jawRight: "Jaw corner on the right",
};
const KEY_STEP = 4;
const KEYS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
};

export default function CheckDots({
  shot,
  moves,
  onMove,
  onDone,
}: {
  shot: Shot;
  moves: Moves;
  onMove: (moves: Moves) => void;
  onDone: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  // Where the finger is on the dot, so picking it up doesn't make it jump.
  const grip = useRef<Point | null>(null);
  const placed = applyMoves(shot.marks, moves);

  useEffect(() => {
    holderRef.current?.replaceChildren(shot.picture);
  }, [shot]);

  function moveTo(mark: Movable, to: Point) {
    const inside = {
      x: Math.max(0, Math.min(WIDTH, to.x)),
      y: Math.max(0, Math.min(HEIGHT, to.y)),
    };
    onMove({
      ...moves,
      [mark]: moveBetween(shot.marks, shot.marks[mark], inside),
    });
  }

  function pointOf(e: PointerEvent): Point {
    const box = stageRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * WIDTH,
      y: ((e.clientY - box.top) / box.height) * HEIGHT,
    };
  }

  function onKey(e: KeyboardEvent, mark: Movable) {
    const by = KEYS[e.key];
    if (!by) return;
    e.preventDefault();
    moveTo(mark, { x: placed[mark].x + by.x, y: placed[mark].y + by.y });
  }

  const line = (a: Point, b: Point) => (
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
  );

  return (
    <>
      <p style={{ margin: "0 0 12px", lineHeight: 1.5 }}>
        Drag the three dots: the top one to the middle of your{" "}
        <strong>hairline</strong>, the others to the{" "}
        <strong>corners of your jaw</strong>, where it turns up towards your
        ears. This is the part that matters most.
      </p>
      <div className="camera-stage" ref={stageRef}>
        <div ref={holderRef} />
        <svg
          className="scan-lines"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          aria-hidden="true"
        >
          {line(placed.hairline, placed.chin)}
          {line(placed.templeLeft, placed.templeRight)}
          {line(placed.cheekLeft, placed.cheekRight)}
          {line(placed.jawLeft, placed.jawRight)}
        </svg>
        {MOVABLE.map((mark) => (
          <button
            key={mark}
            type="button"
            className="scan-dot"
            aria-label={`${LABEL[mark]}. Drag it, or use the arrow keys.`}
            style={{
              left: `${(placed[mark].x / WIDTH) * 100}%`,
              top: `${(placed[mark].y / HEIGHT) * 100}%`,
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const p = pointOf(e);
              grip.current = {
                x: placed[mark].x - p.x,
                y: placed[mark].y - p.y,
              };
            }}
            onPointerMove={(e) => {
              if (!grip.current) return;
              const p = pointOf(e);
              moveTo(mark, { x: p.x + grip.current.x, y: p.y + grip.current.y });
            }}
            onPointerUp={() => (grip.current = null)}
            onPointerCancel={() => (grip.current = null)}
            onKeyDown={(e) => onKey(e, mark)}
          />
        ))}
      </div>
      <p className="muted">
        Can’t see your hairline or jaw? Leave that dot where it is. It starts at
        a typical spot.
      </p>
      <button className="btn" onClick={onDone}>
        The dots look right
      </button>
    </>
  );
}
