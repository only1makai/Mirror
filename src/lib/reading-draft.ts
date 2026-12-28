import type { ReadingSuggestion } from "@/lib/types";

// The last automatic reading, kept in this browser until it is saved. Leaving
// the form and coming back used to pay for the same photos to be read again.
// It stays on the device because the server only stores what the user has
// reviewed and saved.
const KEY = "mirror-reading-draft";

type Draft = {
  sessionId: string;
  suggestion: ReadingSuggestion;
  modelVersion: string;
};

// Storage can be full or blocked. Losing the draft only means reading again.
export function keepDraft(draft: Draft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {}
}

// `modelVersion` must match, so a draft from before an update that changed the
// form is never loaded into the new one.
export function loadDraft(sessionId: string, modelVersion: string) {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) ?? "null") as Draft | null;
    return draft?.sessionId === sessionId && draft.modelVersion === modelVersion
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
