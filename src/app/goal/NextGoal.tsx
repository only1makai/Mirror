"use client";

import { useRouter } from "next/navigation";
import { useSave } from "@/app/you/hair/useSave";
import { setGoal } from "./actions";
import GoalForm from "./GoalForm";

// After an event. Stay Ready first, because it is one tap and keeps the same
// daily steps going.
export default function NextGoal({ today }: { today: string }) {
  const router = useRouter();
  const { busy, error, save } = useSave();

  async function stayReady() {
    const ok = await save(() =>
      setGoal({ kind: "stay_ready", name: null, target_on: null }),
    );
    if (ok) router.refresh();
  }

  return (
    <>
      <div className="card">
        <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.5 }}>
          Keep the same daily steps and weekly photos, with no countdown.
        </p>
        {error && (
          <div className="banner danger" role="alert">
            That didn’t save: {error}
          </div>
        )}
        <button type="button" className="btn" disabled={busy} onClick={stayReady}>
          {busy ? "Saving…" : "Stay Ready"}
        </button>
      </div>
      <div className="card">
        <GoalForm today={today} offerStayReady={false} />
      </div>
    </>
  );
}
