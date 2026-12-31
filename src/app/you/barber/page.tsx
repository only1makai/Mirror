import Link from "next/link";
import TabBar from "@/components/TabBar";
import CutDrawing from "@/components/CutDrawing";
import LoadError from "@/components/LoadError";
import { createClient } from "@/lib/supabase/server";
import { signPhotos } from "@/lib/photos";
import { loadHair, type Haircut } from "@/lib/hair/load";
import { barberNotes, pickCuts } from "@/lib/hair/pick";
import { dayIn, formatDay } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import { ANGLES, ANGLE_LABEL } from "@/lib/types";
import type { FullSession } from "@/lib/photo-week";
import PhotoChooser from "./PhotoChooser";

export const dynamic = "force-dynamic";

// Enough to go back about five months at one set a week.
const PHOTO_CHOICES = 21;

// Photos taken while the user was wearing a cut they kept: from the day they
// got it until the day they got the next one. This cut's own photos come
// first. Expects both lists newest first.
function photosOfKeptCut(
  sessions: FullSession[],
  haircuts: Haircut[],
  cutId: string,
  zone: string,
): FullSession | undefined {
  const kept = haircuts
    .map((h, i) => ({ ...h, until: haircuts[i - 1]?.cut_on }))
    .filter((h) => h.verdict === "keep")
    .sort(
      (a, b) =>
        Number(b.haircut_id === cutId) - Number(a.haircut_id === cutId),
    );
  for (const h of kept) {
    const found = sessions.find((s) => {
      const day = dayIn(zone, new Date(s.captured_at));
      return day >= h.cut_on && (!h.until || day < h.until);
    });
    if (found) return found;
  }
}

async function BarberContent({ cutId }: { cutId: string | undefined }) {
  const supabase = await createClient();
  const [hair, recent, zone] = await Promise.all([
    loadHair(),
    supabase
      .from("sessions")
      .select("id, captured_at, lighting_score, photos(angle, storage_path)")
      .order("captured_at", { ascending: false })
      .limit(PHOTO_CHOICES),
    userTimeZone(),
  ]);

  if (hair.error) return <LoadError error={hair.error} />;
  if (!hair.answers) {
    return (
      <p className="muted">
        <Link href="/you/hair">Answer a few questions about your hair</Link> and
        the words to say show up here.
      </p>
    );
  }

  const cut =
    hair.cuts.find((c) => c.id === cutId) ??
    pickCuts(hair.cuts, hair.advice, hair.answers, hair.haircuts)[0]?.cut;
  if (!cut) {
    return (
      <p className="muted">
        No cut on the list fits all your answers.{" "}
        <Link href="/you/hair">Change them</Link>
      </p>
    );
  }

  const { avoid, watchFor } = barberNotes(
    cut,
    hair.cuts,
    hair.advice,
    hair.answers,
    hair.haircuts,
  );
  const lastTime = hair.haircuts.find(
    (h) => h.haircut_id === cut.id && h.verdict,
  );

  const sessions = ((recent.data ?? []) as FullSession[]).filter((s) =>
    ANGLES.every((a) => s.photos.some((p) => p.angle === a)),
  );
  // A photo chosen long ago may be older than the recent ones.
  const chosenId = hair.profile!.barber_session_id;
  const older =
    chosenId && !sessions.some((s) => s.id === chosenId)
      ? await supabase
          .from("sessions")
          .select("id, captured_at, lighting_score, photos(angle, storage_path)")
          .eq("id", chosenId)
          .maybeSingle()
      : null;
  const shown =
    sessions.find((s) => s.id === chosenId) ??
    (older?.data as FullSession | null | undefined) ??
    photosOfKeptCut(sessions, hair.haircuts, cut.id, zone);

  const [photos, choices] = await Promise.all([
    shown ? signPhotos(shown.photos) : null,
    Promise.all(
      sessions.map(async (s) => ({
        id: s.id,
        label: new Intl.DateTimeFormat("en-US", {
          timeZone: zone,
          month: "short",
          day: "numeric",
        }).format(new Date(s.captured_at)),
        url: (await signPhotos(s.photos.filter((p) => p.angle === "front")))
          .front,
      })),
    ),
  ]);

  return (
    <>
      <LoadError error={recent.error ?? older?.error ?? null} />

      <h2 className="card-title">{cut.display_name}</h2>
      <CutDrawing id={cut.id} name={cut.display_name} />
      {shown && photos && (
        <>
          <div className="barber-photos" style={{ marginBottom: 4 }}>
            {ANGLES.map(
              (a) =>
                photos[a] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={a} src={photos[a]} alt={ANGLE_LABEL[a]} />
                ),
            )}
          </div>
          <p className="muted" style={{ marginTop: 0 }}>
            My hair on {formatDay(dayIn(zone, new Date(shown.captured_at)))}
          </p>
        </>
      )}

      <div className="card">
        <h3 className="card-title">Say this</h3>
        <p className="barber-words">{cut.say_this}</p>
      </div>

      {lastTime?.verdict === "change" && lastTime.note && (
        <div className="card">
          <h3 className="card-title">Different from last time</h3>
          <p className="barber-words">{lastTime.note}</p>
        </div>
      )}

      <div className="card">
        <h3 className="card-title">Avoid</h3>
        <ul className="barber-list">
          {avoid.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3 className="card-title">Watch for in the chair</h3>
        <ul className="barber-list">
          {watchFor.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      </div>

      <p className="muted">
        Upkeep: {cut.upkeep.toLowerCase()}. This is barber practice, not research, and your barber can
        see your hair.
      </p>

      {choices.length > 0 && (
        <PhotoChooser
          choices={choices.flatMap((c) => (c.url ? [{ ...c, url: c.url }] : []))}
        />
      )}
    </>
  );
}

export default async function BarberPage({
  searchParams,
}: {
  searchParams: Promise<{ cut?: string | string[] }>;
}) {
  const { cut } = await searchParams;
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/you/hair" className="muted">
          ‹ Your hair
        </Link>
        <h1>Barber card</h1>
        <BarberContent cutId={typeof cut === "string" ? cut : undefined} />
      </div>
      <TabBar />
    </div>
  );
}
