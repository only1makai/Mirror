"use client";

import type { GlassesProblem } from "@/lib/look/load";
import Choices from "../hair/Choices";
import { useSave } from "../hair/useSave";
import { saveGlassesProblems } from "../look-actions";

const OPTIONS: { value: GlassesProblem; label: string }[] = [
  { value: "slides", label: "They slide down" },
  { value: "pinches", label: "They pinch" },
  { value: "cheeks", label: "They touch my cheeks" },
  { value: "strong_lenses", label: "Thick lenses" },
];

export default function ProblemQuestion({
  current,
}: {
  current: GlassesProblem[];
}) {
  const { busy, error, save } = useSave();
  return (
    <div className="card">
      <Choices
        label="Anything wrong with the pair you have? Saves when you tap. Skip it if not."
        options={OPTIONS}
        on={current}
        disabled={busy}
        onTap={(v) =>
          save(() =>
            saveGlassesProblems(
              current.includes(v)
                ? current.filter((c) => c !== v)
                : [...current, v],
            ),
          )
        }
      />
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
    </div>
  );
}
