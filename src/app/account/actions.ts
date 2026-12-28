"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ANGLES, PHOTO_BUCKET } from "@/lib/types";

const LIST_PAGE = 1000;
// Storage refuses more than 1000 paths in one call.
const REMOVE_BATCH = 1000;

export type ResetFaceHistoryResult =
  | { ok: true; sessionsDeleted: number; photosDeleted: number }
  | { ok: false; stage: "storage" | "database"; message: string };

// Storage-first, then DB — deliberately, not incidentally. Storage and
// Postgres are two separate systems with no shared transaction, so this
// can't be perfectly atomic. If the Storage delete fails, nothing in the
// DB has changed yet: the user's sessions are still visibly intact and
// they can just retry. If Storage succeeds and the DB delete then fails,
// the actual photos — the privacy-critical part — are already gone; what's
// left is a metadata cleanup problem (sessions pointing at missing files),
// which is the better of the two ways this can partially fail.
export async function resetFaceHistory(): Promise<ResetFaceHistoryResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false, stage: "database", message: "Not authenticated." };
  }

  // 1. Find every photo before anything is deleted: .remove() needs explicit
  //    paths. The rows are not the whole list, because an upload that failed
  //    partway can leave a file that no row points at, so the user's folder in
  //    storage is read as well.
  const { data: photos, error: photosError } = await supabase
    .from("photos")
    .select("storage_path");

  if (photosError) {
    return { ok: false, stage: "database", message: photosError.message };
  }

  const paths = new Set((photos ?? []).map((p) => p.storage_path as string));

  for (let offset = 0; ; offset += LIST_PAGE) {
    const { data: folders, error: listError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .list(user.id, { limit: LIST_PAGE, offset });
    if (listError) {
      return { ok: false, stage: "storage", message: listError.message };
    }
    for (const { name } of folders) {
      // One folder per session, holding one file per angle.
      for (const a of ANGLES) paths.add(`${user.id}/${name}/${a}.jpg`);
    }
    if (folders.length < LIST_PAGE) break;
  }

  // 2. Delete the actual files first. Paths with no file are skipped, so the
  //    count comes from what storage says it removed.
  const all = [...paths];
  let photosDeleted = 0;
  for (let i = 0; i < all.length; i += REMOVE_BATCH) {
    const { data: removed, error: storageError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .remove(all.slice(i, i + REMOVE_BATCH));
    if (storageError) {
      return { ok: false, stage: "storage", message: storageError.message };
    }
    photosDeleted += removed.length;
  }

  // 3. Delete the sessions. RLS + the FK cascade chain (photos, and once
  //    Step 3/4 land, readings -> reading_dimorphism_findings /
  //    condition_findings, per 0001_init.sql:22 and 0003_readings.sql:50,
  //    118, 151) handle everything downstream. logs/stack_items are
  //    untouched by design — no FK to sessions, confirmed structurally,
  //    not just by convention.
  const { error: deleteError, count } = await supabase
    .from("sessions")
    .delete({ count: "exact" })
    .eq("user_id", user.id);

  if (deleteError) {
    return {
      ok: false,
      stage: "database",
      message: `Photos were deleted, but removing the session records failed: ${deleteError.message}. Your photos are gone. Reset again to clear the leftover records.`,
    };
  }

  // 4. Face shape scans have no photos, but they were read from a face.
  const { error: scansError } = await supabase
    .from("face_shape_scans")
    .delete()
    .eq("user_id", user.id);
  if (scansError) {
    return {
      ok: false,
      stage: "database",
      message: `Your photos are gone, but removing your saved face shape scans failed: ${scansError.message}. Reset again to clear them.`,
    };
  }

  revalidatePath("/");
  revalidatePath("/you", "layout");
  revalidatePath("/compare");

  return {
    ok: true,
    sessionsDeleted: count ?? 0,
    photosDeleted,
  };
}
