"use client";

import type { BeardPick } from "@/lib/look/beard";
import { useSave } from "../hair/useSave";
import { startBeardTrial } from "../look-actions";

export default function BeardPickCard({
  pick,
  trying,
  lastNote,
}: {
  pick: BeardPick;
  // Already on trial, so it can't be started twice.
  trying: boolean;
  // What the user said to change last time.
  lastNote: string | null;
}) {
  const { busy, error, save } = useSave();
  const { style } = pick;
  return (
    <div className="card">
      <h3 className="card-title">{style.display_name}</h3>
      <p style={{ margin: "0 0 8px", fontSize: 15, lineHeight: 1.5 }}>
        {pick.reason}
      </p>
      <p style={{ margin: "0 0 8px", fontSize: 15, lineHeight: 1.5 }}>
        {style.how}
      </p>
      {lastNote && (
        <p style={{ margin: "0 0 8px", fontSize: 15, lineHeight: 1.5 }}>
          Different from last time: {lastNote}
        </p>
      )}
      <p className="muted" style={{ margin: "0 0 12px" }}>
        {pick.source_url ? (
          <a
            className="muted"
            href={pick.source_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: "underline" }}
          >
            {pick.basis}
          </a>
        ) : (
          pick.basis
        )}
        <br />
        Upkeep: {style.upkeep.toLowerCase()}
      </p>
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
      {trying ? (
        <p className="muted" style={{ margin: 0 }}>
          You’re trying this one now.
        </p>
      ) : (
        <button
          type="button"
          className="btn secondary compact"
          disabled={busy}
          onClick={() => save(() => startBeardTrial(style.id))}
        >
          Try it for two weeks
        </button>
      )}
    </div>
  );
}
