"use client";

import { useId, useState } from "react";

export type Info = { text: string[]; source?: { name: string; href: string } };

// A question's label, with a button that explains the question when there is
// something to explain. Closed at first, so the form stays short.
export default function FieldLabel({
  label,
  htmlFor,
  info,
}: {
  label: string;
  htmlFor?: string;
  info?: Info;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!info) return <label htmlFor={htmlFor}>{label}</label>;

  return (
    <>
      <div className="label-row">
        <label htmlFor={htmlFor}>{label}</label>
        <button
          type="button"
          className="info-btn"
          aria-label={`What this means: ${label}`}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden="true">{open ? "×" : "i"}</span>
        </button>
      </div>
      <div id={id} className="info-text" hidden={!open}>
        {info.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {info.source && (
          <p className="muted">
            Based on{" "}
            <a href={info.source.href} target="_blank" rel="noreferrer">
              {info.source.name}
            </a>
          </p>
        )}
      </div>
    </>
  );
}
