"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { WeekAnswer } from "@/lib/one-thing";

export type Result = { ok: true } | { ok: false; error: string };

// Row level security in 0016_tip_cards.sql ties an answer to the user's own
// scan, and the database checks the card and the answer.
export async function answerOneThing(input: WeekAnswer): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("weekly_answers")
    .upsert(input, { onConflict: "session_id,card_id" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  return { ok: true };
}

// Takes back "I'll do it", so the same suggestion comes up again.
export async function undoOneThing(
  sessionId: string,
  cardId: string,
): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("weekly_answers")
    .delete()
    .eq("session_id", sessionId)
    .eq("card_id", cardId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  return { ok: true };
}
