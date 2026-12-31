"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import type { Verdict } from "@/lib/hair/pick";
import type { BeardNever, Coverage } from "@/lib/look/beard";
import type { GlassesProblem, Height } from "@/lib/look/load";
import type { Result } from "./hair/actions";

const NOT_SIGNED_IN: Result = { ok: false, error: "You are not signed in." };

function done(error: { message: string } | null): Result {
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/look");
  revalidatePath("/you");
  revalidatePath("/you/hair");
  revalidatePath("/you/beard");
  revalidatePath("/you/glasses");
  revalidatePath("/you/teeth");
  return { ok: true };
}

// Every card saves to the same row, so each one names only its own columns.
// Values are checked by the constraints in 0008_look_cards.sql.
async function saveProfile(patch: Record<string, unknown>): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NOT_SIGNED_IN;
  const { error } = await supabase
    .from("look_profiles")
    .upsert(
      { user_id: user.id, ...patch, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  return done(error);
}

export async function saveBeardAnswers(a: {
  coverage: Coverage;
  weeklyTrims: number;
  nevers: BeardNever[];
}): Promise<Result> {
  return saveProfile({
    beard_coverage: a.coverage,
    weekly_trims: a.weeklyTrims,
    beard_nevers: a.nevers,
  });
}

export async function saveGlassesProblems(
  problems: GlassesProblem[],
): Promise<Result> {
  return saveProfile({ glasses_problems: problems });
}

export async function saveHeight(height: Height): Promise<Result> {
  return saveProfile({ height });
}

export async function setTeethTips(on: boolean): Promise<Result> {
  return saveProfile({ show_teeth: on });
}

export async function startBeardTrial(styleId: string): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NOT_SIGNED_IN;
  const { error } = await supabase.from("beard_trials").insert({
    user_id: user.id,
    style_id: styleId,
    started_on: dayIn(await userTimeZone()),
  });
  return done(error);
}

export async function setTrialVerdict(
  id: string,
  verdict: Verdict,
  note: string,
): Promise<Result> {
  const supabase = await createClient();
  // single() turns "no row matched" into an error instead of a silent success.
  const { error } = await supabase
    .from("beard_trials")
    .update({ verdict, note: note.trim().slice(0, 200) || null })
    .eq("id", id)
    .select("id")
    .single();
  return done(error);
}

export async function removeBeardTrial(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("beard_trials")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  return done(error);
}
