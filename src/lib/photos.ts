import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_BUCKET, SIGNED_URL_TTL, type Angle, type Photo } from "@/lib/types";

// Short-lived links for any number of photos, keyed by storage path, in one
// request. One request per photo made Progress slower with every session.
// Runs as the signed-in user, so Storage RLS guarantees only the owner's
// objects can be signed. A photo whose file is missing is left out.
export async function signPaths(
  paths: string[],
): Promise<{ urls: Map<string, string>; error: { message: string } | null }> {
  const urls = new Map<string, string>();
  if (paths.length === 0) return { urls, error: null };
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL);
  for (const d of data ?? []) {
    if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  }
  return { urls, error };
}

export async function signPhotos(
  photos: Pick<Photo, "angle" | "storage_path">[],
): Promise<Partial<Record<Angle, string>>> {
  const { urls } = await signPaths(photos.map((p) => p.storage_path));
  const out: Partial<Record<Angle, string>> = {};
  for (const p of photos) {
    const url = urls.get(p.storage_path);
    if (url) out[p.angle] = url;
  }
  return out;
}
