"use client";

import { useSave } from "../hair/useSave";
import { setTeethTips } from "../look-actions";

export default function TeethSwitch({ on }: { on: boolean }) {
  const { busy, error, save } = useSave();
  return (
    <>
      <button
        type="button"
        className={on ? "btn secondary" : "btn"}
        disabled={busy}
        onClick={() => save(() => setTeethTips(!on))}
      >
        {on ? "Turn off teeth tips" : "Show teeth tips"}
      </button>
      {error && (
        <div className="banner danger" role="alert" style={{ marginTop: 12 }}>
          That didn’t save: {error}
        </div>
      )}
    </>
  );
}
