"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDay } from "@/lib/day";
import type { Option } from "@/lib/hair/load";
import { decide, type JawCorner } from "@/lib/shape/decide";
import type { Marks, Moves } from "@/lib/shape/measure";
import { inWords, nameIn } from "@/lib/shape/words";
import Choices from "../hair/Choices";
import { useSave } from "../hair/useSave";
import type { EarlierScan } from "./FaceScan";
import { saveShapeScan } from "./actions";

const JAW: { value: JawCorner; label: string }[] = [
  { value: "curve", label: "One smooth curve" },
  { value: "corner", label: "A clear corner" },
];

export default function ShapeResult({
  photos,
  moves,
  shapes,
  earlier,
  onCheckAgain,
  onScanAgain,
}: {
  photos: Marks[];
  moves: Moves;
  shapes: Option[];
  earlier: EarlierScan | null;
  onCheckAgain: () => void;
  onScanAgain: () => void;
}) {
  const router = useRouter();
  const { busy, error, save } = useSave();
  const [jaw, setJaw] = useState<JawCorner | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const result = decide(photos, moves, jaw);

  const question = result.asksJaw && (
    <div className="card">
      <Choices
        label="Run a finger along your jaw from ear to chin. What do you feel? Photos can’t tell this well."
        options={JAW}
        on={jaw ? [jaw] : []}
        onTap={(j) => {
          setJaw(j);
          setPicked(null);
        }}
      />
    </div>
  );
  if (!result.shapes) return question;

  const { first, second } = result.shapes;
  const own = picked !== null && picked !== first;
  const chosen = picked ?? first;

  const before = earlier && [
    earlier.face_shape_primary_id,
    earlier.face_shape_secondary_id,
  ];
  const day = earlier && formatDay(earlier.scanned_on);
  const compared = !earlier
    ? "Scan once more on another day. If you get the same shape, you can trust it more."
    : earlier.face_shape_primary_id === first
      ? `That’s the same as ${day}, so it’s settled until your weight, beard or hairline changes.`
      : before!.includes(first) || before!.includes(second)
        ? `On ${day} you saved ${nameIn(shapes, earlier.face_shape_primary_id)}. The two are close, so go with the one that looks right to you.`
        : `On ${day} you saved ${nameIn(shapes, earlier.face_shape_primary_id)}, which is different. Check the dots, then go with the one that looks right to you.`;

  return (
    <>
      <div className="card">
        <h2 className="card-title">
          {second
            ? `Mostly ${nameIn(shapes, first)}, some ${nameIn(shapes, second)}`
            : `Your face shape is ${nameIn(shapes, first)}`}
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          {result.agreed === result.photos
            ? `All ${result.photos} photos agreed. `
            : `${result.agreed} of ${result.photos} photos agreed. `}
          {compared}
        </p>
      </div>

      {question}

      <div className="card">
        <Choices
          label="Not right? Tap the one that is. Yours always wins."
          options={shapes.map((s) => ({ value: s.id, label: s.display_name }))}
          on={[chosen]}
          disabled={busy}
          onTap={setPicked}
        />
        {error && (
          <div className="banner danger" role="alert">
            That didn’t save: {error}
          </div>
        )}
        <button
          className="btn"
          disabled={busy}
          onClick={async () => {
            const ok = await save(() =>
              saveShapeScan(
                own
                  ? { first: chosen, second: null, source: "manual" }
                  : { first, second, source: "scan" },
              ),
            );
            if (ok) router.push("/look");
          }}
        >
          {busy ? "Saving" : `Save ${nameIn(shapes, chosen)}`}
        </button>
      </div>

      <div className="card">
        <h2 className="card-title">Your proportions</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          If your face were 10 wide at the cheekbones. There’s no right number.
        </p>
        {inWords(result.proportions).map((p) => (
          <div key={p.label} className="list-item">
            <span className="muted">{p.label}</span>
            <span>{p.value}</span>
          </div>
        ))}
      </div>

      <details className="card fold">
        <summary>
          <span>
            How sure is this?
            <span className="muted">What a phone photo can’t tell</span>
          </span>
        </summary>
        <div className="fold-body">
          <p>
            Checked against 242 photos measured by hand, the scan by itself gave
            the same shape about 6 times in 10, and about 3 in 4 with the dots in
            the right place. Round and square were counted as one, because your
            answer about your jaw decides between them.
          </p>
          <p>
            Jaw width is the weakest part, and a beard or hair over your
            forehead hides what the dots need.
          </p>
          <p>
            Most of those photos were of white adults, so the lines between
            shapes may fit other faces less well. Shapes are a barber’s
            shorthand, not a fact about you.
          </p>
        </div>
      </details>

      <div className="row">
        <button className="btn ghost" onClick={onCheckAgain}>
          Move the dots
        </button>
        <button className="btn ghost" onClick={onScanAgain}>
          Scan again
        </button>
      </div>
    </>
  );
}
