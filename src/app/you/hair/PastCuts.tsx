"use client";

import { useState } from "react";
import type { Haircut, Option } from "@/lib/hair/load";
import type { Verdict } from "@/lib/hair/pick";
import { formatDay } from "@/lib/day";
import Choices from "./Choices";
import { VERDICT_OPTIONS } from "./options";
import { addHaircut, removeHaircut, setVerdict } from "./actions";
import { useSave } from "./useSave";

// Keep, change or not again. "Change" waits for a note, because the note is
// what the barber card repeats next time.
export function VerdictQuestion({
  haircut,
  onDone,
}: {
  haircut: Haircut;
  onDone?: () => void;
}) {
  const [changing, setChanging] = useState(haircut.verdict === "change");
  const [note, setNote] = useState(haircut.note ?? "");
  const { busy, error, save } = useSave();

  async function answer(verdict: Verdict, text: string) {
    if (await save(() => setVerdict(haircut.id, verdict, text))) onDone?.();
  }

  return (
    <>
      <Choices
        label="Keep it, change it, or not again?"
        options={VERDICT_OPTIONS}
        on={changing ? ["change"] : haircut.verdict ? [haircut.verdict] : []}
        disabled={busy}
        onTap={(v) => {
          setChanging(v === "change");
          if (v !== "change") answer(v, "");
        }}
      />
      {changing && (
        <>
          <div className="field">
            <label htmlFor={`note-${haircut.id}`}>
              What should be different next time?
            </label>
            <input
              id={`note-${haircut.id}`}
              className="input"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. leave more length at the front"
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

function Row({ haircut, name }: { haircut: Haircut; name: string }) {
  const [editing, setEditing] = useState(false);
  const { busy, error, save } = useSave();
  const verdict = VERDICT_OPTIONS.find((v) => v.value === haircut.verdict);

  return (
    <div className="list-item" style={{ display: "block" }}>
      <div className="topbar" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ fontWeight: 600 }}>{name}</div>
          <div className="muted">
            {formatDay(haircut.cut_on)}
            {verdict && ` · ${verdict.label}`}
            {haircut.note && `: ${haircut.note}`}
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
          <VerdictQuestion haircut={haircut} onDone={() => setEditing(false)} />
          <button
            type="button"
            className="linkbtn"
            style={{ minHeight: 44 }}
            disabled={busy}
            onClick={() => save(() => removeHaircut(haircut.id))}
          >
            Remove this haircut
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

export default function PastCuts({
  haircuts,
  cuts,
  today,
}: {
  haircuts: Haircut[];
  cuts: Option[];
  today: string;
}) {
  const [adding, setAdding] = useState(false);
  const [cutId, setCutId] = useState("");
  const [cutOn, setCutOn] = useState(today);
  const { busy, error, save } = useSave();

  async function add() {
    if (await save(() => addHaircut(cutId, cutOn))) {
      setAdding(false);
      setCutId("");
    }
  }

  return (
    <>
      <h2>Cuts you’ve had</h2>
      {haircuts.length === 0 ? (
        <p className="muted">
          Add one you remember liking or hating. It changes your picks.
        </p>
      ) : (
        <div className="card">
          {haircuts.map((h) => (
            <Row
              key={h.id}
              haircut={h}
              name={
                cuts.find((c) => c.id === h.haircut_id)?.display_name ??
                h.haircut_id
              }
            />
          ))}
        </div>
      )}

      {adding ? (
        <div className="card">
          <div className="field">
            <label htmlFor="past-cut">Which cut?</label>
            <select
              id="past-cut"
              className="select"
              value={cutId}
              onChange={(e) => setCutId(e.target.value)}
            >
              <option value="">Choose one</option>
              {cuts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.display_name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="past-cut-day">When? A rough date is fine.</label>
            <input
              id="past-cut-day"
              className="input"
              type="date"
              max={today}
              value={cutOn}
              onChange={(e) => setCutOn(e.target.value)}
            />
          </div>
          {error && (
            <div className="banner danger" role="alert">
              That didn’t save: {error}
            </div>
          )}
          <button
            type="button"
            className="btn"
            disabled={busy || !cutId || !cutOn}
            onClick={add}
          >
            Add haircut
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn secondary"
          style={{ marginBottom: 14 }}
          onClick={() => setAdding(true)}
        >
          Add a past haircut
        </button>
      )}
    </>
  );
}
