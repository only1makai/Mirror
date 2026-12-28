"use client";

import { useRouter } from "next/navigation";
import type { Habit } from "@/lib/routine";
import type { Schedule } from "@/lib/types";
import { useSave } from "./hair/useSave";
import { addStackItem } from "./actions";

// One tap: a habit has no brand to name and no start date that matters.
export default function AddHabit({
  habit,
  schedule,
}: {
  habit: Habit;
  schedule: Schedule;
}) {
  const router = useRouter();
  const { busy, error, save } = useSave();

  async function add() {
    const ok = await save(async () => {
      const res = await addStackItem({
        product_name: habit.name,
        product_category: habit.category,
        schedule,
        started_at: null,
      });
      return res.ok
        ? { ok: true }
        : { ok: false, error: res.error ?? "Save failed" };
    });
    if (ok) router.refresh();
  }

  return (
    <span>
      {error && (
        <span className="muted" role="alert">
          That didn’t save.{" "}
        </span>
      )}
      <button
        type="button"
        className="btn secondary compact"
        aria-label={`Add ${habit.name}`}
        disabled={busy}
        onClick={add}
      >
        Add
      </button>
    </span>
  );
}
