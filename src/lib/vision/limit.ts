import "server-only";
import { createClient } from "@/lib/supabase/server";

export class ReadingLimitError extends Error {
  constructor(
    message: string,
    // False when the limit could not be checked, which is worth another try.
    readonly reached: boolean,
  ) {
    super(message);
    this.name = "ReadingLimitError";
  }
}

const BY_HAND = "You can still fill in the form yourself.";

const REACHED: Record<string, string> = {
  photos: `These photos have already been read twice. ${BY_HAND}`,
  person: `You’ve used your automatic readings for the last 7 days. ${BY_HAND}`,
  everyone: `Mirror has used all its automatic readings for now. ${BY_HAND}`,
};

// Call this right before the Claude call and nowhere earlier: it records an
// attempt, so a request that fails sooner must not reach it. The limits live in
// claim_reading_attempt() (0009), where a user's own key can't change them.
//
// Attempts are not handed back when Claude fails. Some failures are still
// billed, and anything that gives an attempt back could be called by a user to
// reset their own count.
export async function claimReadingAttempt(sessionId: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_reading_attempt", {
    p_session_id: sessionId,
  });
  if (!error && data === "ok") return;
  if (!error && REACHED[data]) throw new ReadingLimitError(REACHED[data], true);

  // Anything unexpected means no call. An unchecked limit is no limit, and the
  // form works without the photos being read.
  console.error("reading limit check failed", error?.code ?? data);
  throw new ReadingLimitError(
    `Automatic reading isn’t available right now. ${BY_HAND}`,
    false,
  );
}
