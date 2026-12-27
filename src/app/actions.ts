"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type SkinChange } from "@/lib/types";

export type CheckInInput = {
  date: string;
  // Each is left out until the user touches it, so a skin tap never records
  // the routine as skipped, and the other way round.
  skin_change?: SkinChange | null;
  adherence?: { stack_item_id: string; taken: boolean }[];
};

export async function saveCheckIn(
  input: CheckInInput,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  // The upsert only updates the columns named here. Sleep, notes, shine and
  // breakouts logged before the check-in existed must survive it, so don't
  // add them back as nulls.
  const { data: log, error } = await supabase
    .from("logs")
    .upsert(
      {
        user_id: user.id,
        date: input.date,
        ...(input.skin_change !== undefined && {
          skin_change: input.skin_change,
        }),
      },
      { onConflict: "user_id,date" },
    )
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  if (input.adherence && input.adherence.length > 0) {
    const { error: adhErr } = await supabase.from("log_adherence").upsert(
      input.adherence.map((a) => ({ log_id: log.id as string, ...a })),
      { onConflict: "log_id,stack_item_id" },
    );
    if (adhErr) return { ok: false, error: adhErr.message };
  }

  // Without this, going to another tab and pressing Back shows the page as it
  // was before the tap.
  revalidatePath("/");
  return { ok: true };
}
