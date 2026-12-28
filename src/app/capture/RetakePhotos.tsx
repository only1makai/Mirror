"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/Modal";
import { discardSession } from "./actions";

export default function RetakePhotos({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function retake() {
    setBusy(true);
    setError(null);
    const res = await discardSession(sessionId).catch(() => ({
      ok: false,
      error: "No connection. Try again.",
    }));
    // Still busy on success: the refresh replaces this with the camera.
    if (res.ok) {
      router.refresh();
      return;
    }
    setBusy(false);
    setError(res.error ?? "That didn’t work. Try again.");
  }

  return (
    <>
      <button
        type="button"
        className="btn secondary"
        style={{ marginBottom: 14 }}
        onClick={() => setOpen(true)}
      >
        Retake these photos
      </button>
      {open && (
        <Modal onClose={() => !busy && setOpen(false)}>
          <p>
            This deletes this week’s three photos, and the reading made from them if
            you saved one. Your older photos stay.
          </p>
          {error && (
            <div className="banner danger" role="alert">
              {error}
            </div>
          )}
          <div className="row">
            <button
              className="btn secondary"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Keep them
            </button>
            <button className="btn danger" onClick={retake} disabled={busy}>
              {busy ? "Deleting…" : "Delete and retake"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
