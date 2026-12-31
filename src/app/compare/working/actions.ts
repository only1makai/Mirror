"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import type { ProductVerdict } from "@/lib/working";

export async function setProductVerdict(
  id: string,
  verdict: ProductVerdict,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  // single() turns "no row matched" into an error instead of a silent success.
  // The allowed answers are checked in 0018_product_verdicts.sql.
  const { error } = await supabase
    .from("stack_items")
    .update({ verdict, verdict_on: dayIn(await userTimeZone()) })
    .eq("id", id)
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/you");
  revalidatePath("/compare/working");
  return { ok: true };
}
