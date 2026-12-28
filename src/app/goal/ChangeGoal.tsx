"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useSave } from "@/app/you/hair/useSave";
import { addDays } from "@/lib/day";
import { MAX_DAYS_AHEAD, type Goal } from "@/lib/goal";
import { dropGoal, moveGoal } from "./actions";
import GoalForm from "./GoalForm";

// Plans change, so moving, swapping and dropping a goal each take a tap or two
// and none of them asks why.
export default function ChangeGoal({
  goal,
  today,
}: {
  goal: Goal;
  today: string;
}) {
  const id = useId();
  const router = useRouter();
  const { busy, error, save } = useSave();
  const [open, setOpen] = useState<"move" | "swap" | null>(null);
  const [on, setOn] = useState(goal.target_on ?? "");
  const stayReady = goal.kind === "stay_ready";

  async function run(action: Parameters<typeof save>[0]) {
    if (await save(action)) {
      setOpen(null);
      router.refresh();
    }
  }

  return (
    <div className="card">
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
      {open === "swap" && (
        <GoalForm today={today} offerStayReady={!stayReady} />
      )}
      {open === "move" && (
        <>
          <div className="field">
            <label htmlFor={`${id}-on`}>New date</label>
            <input
              id={`${id}-on`}
              className="input"
              type="date"
              min={today}
              max={addDays(today, MAX_DAYS_AHEAD)}
              value={on}
              onChange={(e) => setOn(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn"
            disabled={busy || !on}
            onClick={() => run(() => moveGoal(goal.id, on))}
          >
            {busy ? "Saving…" : "Move it"}
          </button>
        </>
      )}
      {open ? (
        <button
          type="button"
          className="btn secondary"
          style={{ marginTop: 10 }}
          disabled={busy}
          onClick={() => setOpen(null)}
        >
          Cancel
        </button>
      ) : (
        <div className="scale wrap">
          {!stayReady && (
            <button type="button" onClick={() => setOpen("move")}>
              Move the date
            </button>
          )}
          <button type="button" onClick={() => setOpen("swap")}>
            {stayReady ? "Get ready for a date" : "Pick something else"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => dropGoal(goal.id))}
          >
            Drop this goal
          </button>
        </div>
      )}
    </div>
  );
}
