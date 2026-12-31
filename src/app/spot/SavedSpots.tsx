"use client";

import { useState } from "react";
import {
  LOOK_LABEL,
  adviceFor,
  afterAnswer,
  isSpotDue,
  type Outcome,
  type Spot,
  type SpotAdvice,
} from "@/lib/spot";
import { formatShortDay } from "@/lib/day";
import Choices from "../you/hair/Choices";
import { useSave } from "../you/hair/useSave";
import { answerSpot, removeSpot } from "./actions";
import Advice from "./Advice";

const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: "gone", label: "Gone" },
  { value: "still_there", label: "Still there" },
  { value: "worse", label: "Worse" },
];

export default function SavedSpots({
  spots,
  rows,
  today,
}: {
  spots: Spot[];
  rows: SpotAdvice[];
  today: string;
}) {
  // What the last answer led to. Kept here because the question itself goes
  // away once it's answered.
  const [told, setTold] = useState<{
    outcome: Outcome;
    askAgain: string | null;
  } | null>(null);
  const { busy, error, save } = useSave();
  const due = spots.filter((s) => isSpotDue(s, today));
  const rest = spots.filter((s) => !isSpotDue(s, today));

  async function answer(spot: Spot, outcome: Outcome) {
    const next = afterAnswer(spot, outcome, today);
    if (await save(() => answerSpot(spot.id, outcome))) {
      setTold({ outcome, askAgain: "ask_on" in next ? next.ask_on : null });
    }
  }

  const doctor =
    told &&
    told.outcome !== "gone" &&
    !told.askAgain &&
    adviceFor(rows, ["not_healing"], { isSensitive: false, inUse: [] });
  const mark = rows.find((r) => r.part === "mark");

  return (
    <>
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}

      {told && (
        <div className="card" role="status">
          {told.outcome === "gone" ? (
            <>
              <p style={{ margin: "0 0 8px", fontSize: 15 }}>
                Good. That one’s done.
              </p>
              {mark && <Advice row={mark} />}
            </>
          ) : told.askAgain ? (
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
              That’s common. A pimple can take several weeks. Mirror will ask
              once more on {formatShortDay(told.askAgain)}. If it starts to
              hurt, grows or bleeds before then, check it again here.
            </p>
          ) : doctor ? (
            doctor.tonight.map((r) => <Advice key={r.id} row={r} />)
          ) : (
            <p style={{ margin: 0, fontSize: 15 }}>
              Have a dermatologist look at it.
            </p>
          )}
        </div>
      )}

      {due.map((s) => (
        <div key={s.id} className="card">
          <h2 className="card-title">
            How’s the spot from {formatShortDay(s.seen_on)}?
          </h2>
          <p className="muted">{LOOK_LABEL[s.look]}</p>
          <Choices
            label="Pick one"
            options={OUTCOMES}
            on={[]}
            disabled={busy}
            onTap={(o) => answer(s, o)}
          />
        </div>
      ))}

      {rest.length > 0 && (
        <details className="card routine-more spot-list">
          <summary>Your saved spots</summary>
          {rest.map((s) => (
            <div key={s.id} className="list-item">
              <div>
                <div>
                  {formatShortDay(s.seen_on)} · {LOOK_LABEL[s.look]}
                </div>
                <div className="muted">
                  {s.outcome
                    ? OUTCOMES.find((o) => o.value === s.outcome)!.label
                    : `Mirror will ask on ${formatShortDay(s.ask_on)}`}
                </div>
              </div>
              <button
                type="button"
                className="linkbtn"
                style={{ minHeight: 44 }}
                aria-label={`Remove the spot from ${formatShortDay(s.seen_on)}`}
                disabled={busy}
                onClick={() => save(() => removeSpot(s.id))}
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
    </>
  );
}
