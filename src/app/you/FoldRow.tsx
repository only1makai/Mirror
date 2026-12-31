"use client";

import { useId, useState, type ReactNode } from "react";

// One line on the You dashboard that opens to the full advice. The note and
// the action stay outside the fold, so a warning never needs a tap to be seen.
export default function FoldRow({
  title,
  note,
  action,
  opened = false,
  children,
}: {
  title: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
  // Turning this on opens the row. The user can still close it.
  opened?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(opened);
  const [wasOpened, setWasOpened] = useState(opened);
  if (opened !== wasOpened) {
    setWasOpened(opened);
    if (opened) setOpen(true);
  }

  return (
    <div className="routine-step fold-row">
      <div className="routine-head">
        <h3>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
          >
            <span>{title}</span>
          </button>
        </h3>
        {action}
      </div>
      {note}
      <div id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
