"use client";

import { useState } from "react";
import type { Verdict } from "@/lib/hair/pick";
import type { BeardTrial } from "@/lib/look/load";
import { formatDay } from "@/lib/day";
import Choices from "../hair/Choices";
import { VERDICT_OPTIONS } from "../hair/options";
import { useSave } from "../hair/useSave";
import { removeBeardTrial, setTrialVerdict } from "../look-actions";

// Keep, change or not again. "Change" waits for a note, because the note is
// what the card repeats next time.
export function TrialQuestion({
  trial,
  onDone,
}: {
  trial: BeardTrial;
  onDone?: () => void;
}) {
  const [changing, setChanging] = useState(trial.verdict === "change");
  const [note, setNote] = useState(trial.note ?? "");
  const { busy, error, save } = useSave();

  async function answer(verdict: Verdict, text: string) {
    if (await save(() => setTrialVerdict(trial.id, verdict, text))) onDone?.();
  }

  return (
    <>
      <Choices
        label="Keep it, change it, or not again?"
        options={VERDICT_OPTIONS}
        on={changing ? ["change"] : trial.verdict ? [trial.verdict] : []}
        disabled={busy}
        onTap={(v) => {
          setChanging(v === "change");
          if (v !== "change") answer(v, "");
        }}
      />
      {changing && (
        <>
          <div className="field">
            <label htmlFor={`note-${trial.id}`}>
              What should be different next time?
            </label>
            <input
              id={`note-${trial.id}`}
              className="input"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. shorter on the cheeks"
            />
          </div>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => answer("change", note)}
          >
            Save
          </button>
        </>
      )}
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
    </>
  );
}

export function TrialRow({ trial, name }: { trial: BeardTrial; name: string }) {
  const [editing, setEditing] = useState(false);
  const { busy, error, save } = useSave();
  const verdict = VERDICT_OPTIONS.find((v) => v.value === trial.verdict);

  return (
    <div className="list-item" style={{ display: "block" }}>
      <div className="topbar" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ fontWeight: 600 }}>{name}</div>
          <div className="muted">
            Since {formatDay(trial.started_on)}
            {verdict && ` · ${verdict.label}`}
            {trial.note && `: ${trial.note}`}
          </div>
        </div>
        <button
          type="button"
          className="linkbtn"
          style={{ minHeight: 44 }}
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          {editing ? "Close" : "Edit"}
        </button>
      </div>
      {editing && (
        <>
          <TrialQuestion trial={trial} onDone={() => setEditing(false)} />
          <button
            type="button"
            className="linkbtn"
            style={{ minHeight: 44 }}
            disabled={busy}
            onClick={() => save(() => removeBeardTrial(trial.id))}
          >
            Remove this one
          </button>
          {error && (
            <div className="banner danger" role="alert">
              That didn’t save: {error}
            </div>
          )}
        </>
      )}
    </div>
  );
}
