"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import type { Result } from "../hair/actions";

// Only the shape is sent here. The photos and measurements stay on the device.
// Both ids are checked by the foreign keys in 0014_face_shape_scans.sql.
export async function saveShapeScan(input: {
  first: string;
  second: string | null;
  source: "scan" | "manual";
}): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const { error } = await supabase.from("face_shape_scans").upsert(
    {
      user_id: user.id,
      scanned_on: dayIn(await userTimeZone()),
      saved_at: new Date().toISOString(),
      face_shape_primary_id: input.first,
      face_shape_secondary_id: input.second,
      source: input.source,
    },
    { onConflict: "user_id,scanned_on" },
  );
  if (error) return { ok: false, error: error.message };
  // Every You card that uses the face shape.
  revalidatePath("/look");
  revalidatePath("/you", "layout");
  return { ok: true };
}
