import "server-only";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { signPaths } from "@/lib/photos";
import { WITH_PRODUCT, withStartDay } from "@/lib/routine";
import type { StackItem } from "@/lib/types";
import {
  pairAround,
  skinBeforeFrom,
  type Day,
  type Pair,
  type TrackedItem,
} from "@/lib/working";

export const TRACKED_COLUMNS = `id, product_name, schedule, started_at, created_at, ended_at, verdict, verdict_on, ${WITH_PRODUCT}`;

export function asTracked(rows: unknown, zone: string): TrackedItem[] {
  return withStartDay(
    (rows ?? []) as (Omit<TrackedItem, "counted_from"> &
      Pick<StackItem, "started_at" | "created_at">)[],
    zone,
  );
}

export async function loadTracked(zone: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stack_items")
    .select(TRACKED_COLUMNS)
    // Owned but never started, so there is nothing to judge.
    .eq("on_shelf", false)
    .order("created_at", { ascending: true });
  return { items: asTracked(data, zone), error };
}

export type DatedPhoto = { id: string; day: string; url: string };

// Front photos from before `start` and the latest up to `end`, with links that
// last five minutes. A null pair with no error means there aren't two yet.
export async function loadPair(
  start: string,
  end: string,
  zone: string,
): Promise<{
  pair: Pair<DatedPhoto> | null;
  error: { message: string } | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select("id, captured_at, photos!inner(angle, storage_path)")
    .eq("photos.angle", "front")
    .order("captured_at", { ascending: true });
  if (error) return { pair: null, error };

  const found = pairAround(
    (data ?? []).map((s) => ({
      id: s.id as string,
      day: dayIn(zone, new Date(s.captured_at as string)),
      path: (s.photos as { storage_path: string }[])[0].storage_path,
    })),
    start,
    end,
  );
  if (!found) return { pair: null, error: null };

  const { urls, error: signError } = await signPaths([
    found.before.path,
    found.after.path,
  ]);
  const before = urls.get(found.before.path);
  const after = urls.get(found.after.path);
  if (!before || !after) {
    return {
      pair: null,
      error: signError ?? { message: "a photo’s file is missing." },
    };
  }
  return {
    pair: {
      before: { id: found.before.id, day: found.before.day, url: before },
      after: { id: found.after.id, day: found.after.day, url: after },
      beforeIsLate: found.beforeIsLate,
    },
    error: null,
  };
}

// Check-ins from four weeks before the product until its last day.
export async function loadDays(
  itemId: string,
  start: string,
  end: string,
): Promise<{ days: Day[]; error: { message: string } | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("logs")
    .select("date, skin_change, log_adherence(taken)")
    .eq("log_adherence.stack_item_id", itemId)
    .gte("date", skinBeforeFrom(start))
    .lte("date", end)
    .order("date", { ascending: true });
  return {
    days: (data ?? []).map((l) => ({
      date: l.date as string,
      skin_change: l.skin_change as Day["skin_change"],
      taken: (l.log_adherence as { taken: boolean }[])[0]?.taken ?? null,
    })),
    error,
  };
}
