"use client";

import type { Height } from "@/lib/look/load";
import { saveHeight } from "../look-actions";
import Choices from "./Choices";
import { useSave } from "./useSave";

const OPTIONS: { value: Height; label: string }[] = [
  { value: "shorter", label: "Shorter than most" },
  { value: "between", label: "In between" },
  { value: "taller", label: "Taller than most" },
];

export default function HeightQuestion({ current }: { current: Height | null }) {
  const { busy, error, save } = useSave();
  return (
    <>
      <Choices
        label="How tall are you? It doesn’t change your cuts."
        options={OPTIONS}
        on={current ? [current] : []}
        disabled={busy}
        onTap={(v) => save(() => saveHeight(v))}
      />
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
    </>
  );
}
