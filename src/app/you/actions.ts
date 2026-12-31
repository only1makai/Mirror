"use server";

import { revalidatePath } from "next/cache";
import { addDays, dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import { createClient } from "@/lib/supabase/server";
import { USED_FOR, type UsedFor } from "@/lib/owned";
import { type RoutineSettings } from "@/lib/routine";
import { type Schedule, type StackItem } from "@/lib/types";

export async function addStackItem(input: {
  product_name: string;
  product_category: string | null;
  schedule: Schedule;
  started_at: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase.from("stack_items").insert({
    user_id: user.id,
    product_name: input.product_name,
    product_category: input.product_category,
    schedule: input.schedule,
    // Every product needs a start date, because that is what the date it can be
    // judged on is counted from.
    started_at: input.started_at ?? dayIn(await userTimeZone()),
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/you");
  revalidatePath("/");
  return { ok: true };
}

export async function endStackItem(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const today = dayIn(await userTimeZone());
  const { error } = await supabase
    .from("stack_items")
    .update({ ended_at: today })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/you");
  revalidatePath("/");
  return { ok: true };
}

// For products added before kinds existed. The kind decides how long to wait
// before judging it.
export async function setStackItemKind(
  id: string,
  productCategory: string,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("stack_items")
    .update({ product_category: productCategory })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/you");
  revalidatePath("/");
  return { ok: true };
}

// Something the user owns already, whether or not they use it yet.
export async function addOwned(input: {
  product_name: string;
  product_category: string | null;
  schedule: Schedule;
  used_for: UsedFor;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const used = USED_FOR.find((u) => u.value === input.used_for);
  if (!used) return { ok: false, error: "Pick how long you’ve used it." };
  const started = used.daysAgo !== null;
  const { error } = await supabase.from("stack_items").insert({
    user_id: user.id,
    product_name: input.product_name,
    product_category: input.product_category,
    schedule: input.schedule,
    on_shelf: !started,
    started_at: started
      ? addDays(dayIn(await userTimeZone()), -used.daysAgo)
      : null,
    started_roughly: started,
  });
  return saved(error);
}

// An answer to "Is this working?" was about the last time they used it.
export async function startOwned(id: string) {
  return change(id, {
    on_shelf: false,
    started_at: dayIn(await userTimeZone()),
    started_roughly: false,
    verdict: null,
    verdict_on: null,
  });
}

// Back on the shelf, not ended: they still own it. Starting it again counts
// from that day.
export async function putAway(id: string) {
  return change(id, { on_shelf: true, started_at: null, started_roughly: false });
}

export async function setSchedule(id: string, schedule: Schedule) {
  return change(id, { schedule });
}

async function change(
  id: string,
  values: Partial<
    Pick<
      StackItem,
      | "on_shelf"
      | "started_at"
      | "started_roughly"
      | "schedule"
      | "verdict"
      | "verdict_on"
    >
  >,
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("stack_items")
    .update(values)
    .eq("id", id);
  return saved(error);
}

function saved(
  error: { message: string } | null,
): { ok: true } | { ok: false; error: string } {
  if (error) return { ok: false, error: error.message };
  // The layout covers /you, /you/shelf, /goal and Today.
  revalidatePath("/", "layout");
  return { ok: true };
}

// One row per person, so this replaces the last choice. Nothing in use is
// touched: the setting only changes what the routine suggests.
export async function saveRoutineSettings(
  settings: RoutineSettings,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const { error } = await supabase.from("routine_settings").upsert({
    user_id: user.id,
    effort: settings.effort,
    helps_with: settings.helps_with,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/you");
  return { ok: true };
}
