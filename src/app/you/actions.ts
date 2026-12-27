"use server";

import { revalidatePath } from "next/cache";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import { createClient } from "@/lib/supabase/server";
import { type Schedule } from "@/lib/types";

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
