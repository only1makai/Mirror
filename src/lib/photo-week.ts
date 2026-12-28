import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, dayIn } from "@/lib/day";
import { ANGLES, type Photo, type Session } from "@/lib/types";

// Mirror is for week-to-week change. Checking your face more often than that
// shows nothing new and tends to make people feel worse, so the limit is part
// of the product (PRD v1.2) and not a setting. The daily check-in has none.
// Only testers can skip it (src/lib/tester.ts).
export const DAYS_BETWEEN_PHOTOS = 7;

// Long enough to notice a blurry or badly lit set. Short enough that it can't
// be used to take new photos every day.
const RETAKE_HOURS = 24;

export function canRetake(capturedAt: string): boolean {
  return Date.now() - Date.parse(capturedAt) < RETAKE_HOURS * 3_600_000;
}

export type FullSession = Pick<
  Session,
  "id" | "captured_at" | "lighting_score"
> & {
  photos: Pick<Photo, "angle" | "storage_path">[];
};

// The latest session holding all three photos. Closing the app mid-upload
// leaves a session without them, and that must not cost the user their week.
export async function lastFullSession() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select("id, captured_at, lighting_score, photos(angle, storage_path)")
    .order("captured_at", { ascending: false })
    .limit(10);
  const session =
    ((data ?? []) as FullSession[]).find((s) =>
      ANGLES.every((a) => s.photos.some((p) => p.angle === a)),
    ) ?? null;
  return { session, error };
}

// Counted in the user's calendar days, not 168 hours, so photos taken one
// Sunday evening can be followed by photos the next Sunday morning.
// Returns the day photos reopen, or null when they are open now.
export function photosReopenOn(
  capturedAt: string | undefined,
  timeZone: string,
): string | null {
  if (!capturedAt) return null;
  const reopens = addDays(
    dayIn(timeZone, new Date(capturedAt)),
    DAYS_BETWEEN_PHOTOS,
  );
  return dayIn(timeZone) < reopens ? reopens : null;
}
