"use client";

import { useState } from "react";
import type { Result } from "./actions";

// Runs one save at a time and keeps its error for the screen.
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(action: () => Promise<Result>): Promise<boolean> {
    setBusy(true);
    setError(null);
    let message: string | null = null;
    try {
      const res = await action();
      if (!res.ok) message = res.error;
    } catch {
      message = "No connection";
    }
    setBusy(false);
    setError(message);
    return message === null;
  }

  return { busy, error, save };
}
