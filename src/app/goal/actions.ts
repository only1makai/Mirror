"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import { dateProblem, type GoalKind } from "@/lib/goal";

export type Result = { ok: true } | { ok: false; error: string };

export type NewGoal = {
  kind: GoalKind;
  name: string | null;
  target_on: string | null;
};

function done(error: { message: string } | null): Result {
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/goal");
  // Adding a product there checks it against the date.
  revalidatePath("/you");
  return { ok: true };
}

// The newest row wins, so switching goals is this one insert. The kind, and
// which kinds need a date or a name, are checked by 0011_goals.sql.
export async function setGoal(input: NewGoal): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const today = dayIn(await userTimeZone());
  if (input.kind !== "stay_ready") {
    const problem = dateProblem(input.target_on ?? "", today);
    if (problem) return { ok: false, error: problem };
  }
  const { error } = await supabase.from("goals").insert({
    user_id: user.id,
    kind: input.kind,
    name: input.name,
    target_on: input.target_on,
    started_on: today,
  });
  return done(error);
}

export async function moveGoal(id: string, targetOn: string): Promise<Result> {
  const supabase = await createClient();
  const problem = dateProblem(targetOn, dayIn(await userTimeZone()));
  if (problem) return { ok: false, error: problem };
  const { error } = await supabase
    .from("goals")
    .update({ target_on: targetOn })
    .eq("id", id);
  return done(error);
}

export async function dropGoal(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("goals")
    .update({ ended_on: dayIn(await userTimeZone()) })
    .eq("id", id);
  return done(error);
}
