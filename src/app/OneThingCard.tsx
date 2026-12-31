"use client";

import Link from "next/link";
import TipDetails from "@/components/TipDetails";
import type { OneThing } from "@/lib/one-thing";
import { answerOneThing, undoOneThing } from "./tips/actions";
import { useSave } from "./you/hair/useSave";

export default function OneThingCard({
  week,
  sessionId,
}: {
  week: OneThing;
  sessionId: string;
}) {
  const { busy, error, save } = useSave();

  if (week.state === "started" || week.state === "none") {
    return (
      <section className="card">
        <h2 className="card-title">One thing this week</h2>
        <p className="one-thing-line">
          {week.state === "started"
            ? `You started ${week.name}. That’s your one thing, so keep the rest the same.`
            : "Nothing to change. Keep doing what you’re doing."}
        </p>
      </section>
    );
  }

  const { card, note, toAdd } = week;
  const answer = (a: "taken" | "passed") =>
    save(() =>
      answerOneThing({ session_id: sessionId, card_id: card.id, answer: a }),
    );

  return (
    <section className="card">
      <h2 className="card-title">One thing this week</h2>
      <div className="routine-step tip-alone">
        <h3>{card.title}</h3>
        <TipDetails card={card} />
        {note && <p className="muted">{note}</p>}
        {toAdd && (
          <p>
            <Link href="/you">Add it to your routine on You</Link>
          </p>
        )}
      </div>
      {week.state === "offer" ? (
        <div className="row" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => answer("taken")}
          >
            I’ll do it
          </button>
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={() => answer("passed")}
          >
            Show another
          </button>
        </div>
      ) : (
        <p className="muted" style={{ margin: 0 }} role="status">
          You’re on it. The next one comes with your next photos.{" "}
          <button
            type="button"
            className="linkbtn"
            disabled={busy}
            onClick={() => save(() => undoOneThing(sessionId, card.id))}
          >
            Undo
          </button>
        </p>
      )}
      {error && (
        <div
          className="banner danger"
          role="alert"
          style={{ margin: "12px 0 0" }}
        >
          That didn’t save: {error}
        </div>
      )}
    </section>
  );
}
