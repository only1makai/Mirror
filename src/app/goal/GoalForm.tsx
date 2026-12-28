"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useSave } from "@/app/you/hair/useSave";
import { addDays } from "@/lib/day";
import {
  EVENTS,
  MAX_DAYS_AHEAD,
  MAX_NAME,
  suggestedDate,
  type GoalKind,
} from "@/lib/goal";
import { setGoal } from "./actions";

export default function GoalForm({
  today,
  offerStayReady = true,
}: {
  today: string;
  // Off where Stay Ready is already the goal, or has its own button.
  offerStayReady?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const { busy, error, save } = useSave();
  const [kind, setKind] = useState<GoalKind | null>(null);
  const [name, setName] = useState("");
  const [on, setOn] = useState("");

  const options: { value: GoalKind; label: string }[] = offerStayReady
    ? [...EVENTS, { value: "stay_ready", label: "No date, Stay Ready" }]
    : EVENTS;
  const guess = kind && suggestedDate(kind, today);

  function pick(next: GoalKind) {
    setKind(next);
    setOn(suggestedDate(next, today) ?? "");
  }

  async function submit() {
    if (!kind) return;
    const dated = kind !== "stay_ready";
    const ok = await save(() =>
      setGoal({
        kind,
        name: kind === "custom" ? name.trim() : null,
        target_on: dated ? on : null,
      }),
    );
    if (ok) {
      setKind(null);
      router.refresh();
    }
  }

  const ready =
    kind === "stay_ready" ||
    (!!kind && !!on && (kind !== "custom" || !!name.trim()));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <h2 id={`${id}-kind`} className="card-title">
        What are you getting ready for?
      </h2>
      <div
        className="scale wrap"
        role="group"
        aria-labelledby={`${id}-kind`}
        style={{ marginBottom: kind ? 14 : 0 }}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={kind === o.value ? "on" : ""}
            aria-pressed={kind === o.value}
            disabled={busy}
            onClick={() => pick(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>

      {kind === "custom" && (
        <div className="field">
          <label htmlFor={`${id}-name`}>What is it?</label>
          <input
            id={`${id}-name`}
            className="input"
            value={name}
            maxLength={MAX_NAME}
            onChange={(e) => setName(e.target.value)}
            placeholder="A wedding, a trip, photo day"
          />
        </div>
      )}
      {kind && kind !== "stay_ready" && (
        <div className="field">
          <label htmlFor={`${id}-on`}>When is it?</label>
          <input
            id={`${id}-on`}
            className="input"
            type="date"
            min={today}
            max={addDays(today, MAX_DAYS_AHEAD)}
            value={on}
            onChange={(e) => setOn(e.target.value)}
          />
          {guess && (
            <p className="muted" style={{ margin: "6px 0 0" }}>
              This is a guess. Change it to match yours.
            </p>
          )}
        </div>
      )}
      {kind === "stay_ready" && (
        <p className="muted" style={{ marginTop: 0 }}>
          The same daily steps and weekly photos, with no countdown. You can
          switch to a date any time.
        </p>
      )}

      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
      {kind && (
        <button type="submit" className="btn" disabled={busy || !ready}>
          {busy ? "Saving…" : kind === "stay_ready" ? "Stay Ready" : "Make my plan"}
        </button>
      )}
    </form>
  );
}
