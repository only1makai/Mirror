"use client";

import { useEffect, useRef } from "react";

// No shared modal existed anywhere in this codebase before this — built here
// (alongside TabBar.tsx) rather than inline in a single feature, since a
// confirm-style overlay is the kind of piece other destructive actions will
// want later. Click on the overlay closes; click inside the card doesn't.
export default function Modal({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  // Without this, a keyboard or screen reader stays on the page behind.
  useEffect(() => cardRef.current?.focus(), []);

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        ref={cardRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
