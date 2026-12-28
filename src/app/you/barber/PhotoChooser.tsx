"use client";

import { setBarberPhotos } from "../hair/actions";
import { useSave } from "../hair/useSave";

export default function PhotoChooser({
  choices,
}: {
  choices: { id: string; label: string; url: string }[];
}) {
  const { busy, error, save } = useSave();
  return (
    <details className="card fold">
      <summary>
        <span>
          Choose the photos
          <span className="muted">Pick the week you liked your hair most</span>
        </span>
      </summary>
      <div className="fold-body">
        {error && (
          <div className="banner danger" role="alert">
            That didn’t save: {error}
          </div>
        )}
        <div className="barber-photos" style={{ marginBottom: 0 }}>
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              className="photo-choice"
              disabled={busy}
              onClick={async () => {
                if (await save(() => setBarberPhotos(c.id))) {
                  window.scrollTo({ top: 0 });
                }
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.url} alt="" />
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
