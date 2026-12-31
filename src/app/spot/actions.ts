"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { afterAnswer, firstAsk, type Look, type Outcome } from "@/lib/spot";
import { userTimeZone } from "@/lib/time-zone";
import type { Result } from "../you/hair/actions";

function done(error: { message: string } | null): Result {
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/spot");
  return { ok: true };
}

export async function remindMe(look: Look): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };
  const today = dayIn(await userTimeZone());
  const { error } = await supabase.from("spot_checks").insert({
    user_id: user.id,
    look,
    seen_on: today,
    ask_on: firstAsk(today),
  });
  return done(error);
}

export async function answerSpot(
  id: string,
  outcome: Outcome,
): Promise<Result> {
  const supabase = await createClient();
  const { data, error: readError } = await supabase
    .from("spot_checks")
    .select("look, seen_on")
    .eq("id", id)
    .single();
  if (readError) return done(readError);
  const { error } = await supabase
    .from("spot_checks")
    .update(
      afterAnswer(
        data as { look: Look; seen_on: string },
        outcome,
        dayIn(await userTimeZone()),
      ),
    )
    .eq("id", id)
    // single() turns "no row matched" into an error instead of a silent success.
    .select("id")
    .single();
  return done(error);
}

export async function removeSpot(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("spot_checks")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  return done(error);
}
