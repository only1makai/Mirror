import { createClient } from "@/lib/supabase/server";
import { signPaths } from "@/lib/photos";
import { type Photo, type Angle } from "@/lib/types";
import CompareView, { type SessionView } from "./CompareView";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";

export const dynamic = "force-dynamic";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const { a, b } = await searchParams;
  const supabase = await createClient();

  const { data: sessions, error: queryError } = await supabase
    .from("sessions")
    .select("id, captured_at, photos(angle, storage_path)")
    .order("captured_at", { ascending: true });

  const withPhotos = (sessions ?? [])
    .map((s) => ({
      ...s,
      photos: (s.photos ?? []) as Pick<Photo, "angle" | "storage_path">[],
    }))
    .filter((s) => s.photos.length > 0);
  const { urls, error: signError } = await signPaths(
    withPhotos.flatMap((s) => s.photos.map((p) => p.storage_path)),
  );
  const views: SessionView[] = withPhotos.map((s) => ({
    id: s.id as string,
    captured_at: s.captured_at as string,
    urls: Object.fromEntries(
      s.photos.map((p) => [p.angle, urls.get(p.storage_path)]),
    ) as Partial<Record<Angle, string>>,
  }));
  const sessionsError = queryError ?? signError;

  return (
    <div className="app-shell wide">
      {sessionsError && (
        <div className="container" style={{ paddingBottom: 0 }}>
          <LoadError error={sessionsError} />
        </div>
      )}
      {/* With nothing loaded it would say there are no sessions, or that a
          photo was never taken. */}
      {!sessionsError && (
        // A new pair in the address starts the page over on that pair.
        <CompareView key={`${a} ${b}`} sessions={views} first={a} second={b} />
      )}
      <TabBar />
    </div>
  );
}
