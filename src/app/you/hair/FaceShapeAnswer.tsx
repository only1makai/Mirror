"use client";

import type { Option } from "@/lib/hair/load";
import Choices from "./Choices";
import { setFaceShape } from "./actions";
import { useSave } from "./useSave";

const NOT_SURE = "not_sure";

export default function FaceShapeAnswer({
  faceShapes,
  current,
}: {
  faceShapes: Option[];
  current: string[];
}) {
  const { busy, error, save } = useSave();
  return (
    <>
      <Choices
        label="Your face shape. This one saves when you tap it."
        options={[
          ...faceShapes.map((f) => ({ value: f.id, label: f.display_name })),
          { value: NOT_SURE, label: "Not sure" },
        ]}
        on={current.length > 0 ? current : [NOT_SURE]}
        disabled={busy}
        onTap={(v) => save(() => setFaceShape(v === NOT_SURE ? null : v))}
      />
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
    </>
  );
}
