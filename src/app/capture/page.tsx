import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signPhotos } from "@/lib/photos";
import { isTester } from "@/lib/tester";
import { formatDay } from "@/lib/day";
import { canRetake, lastFullSession, photosReopenOn } from "@/lib/photo-week";
import { loadPhotoTip } from "@/lib/tip-cards-load";
import { userTimeZone } from "@/lib/time-zone";
import CaptureStudio from "./CaptureStudio";
import RetakePhotos from "./RetakePhotos";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import TipDetails from "@/components/TipDetails";

export const dynamic = "force-dynamic";

async function PhotosDone({
  sessionId,
  reopens,
  retake,
}: {
  sessionId: string;
  reopens: string;
  retake: boolean;
}) {
  const supabase = await createClient();
  const { data: readings, error } = await supabase
    .from("readings")
    .select("id")
    .eq("session_id", sessionId)
    .limit(1);
  const tester = await isTester();

  return (
    <div className="container">
      <h1>Scan</h1>
      <LoadError error={error} />
      <div className="card">
        <h2 className="card-title">This week’s photos are done</h2>
        <p style={{ margin: "0 0 8px", fontSize: 15, lineHeight: 1.5 }}>
          Your next photos open on {formatDay(reopens)}.
        </p>
        <p className="muted" style={{ margin: 0 }}>
          Skin and hair change over weeks, so extra photos before then would
          mostly show different light. Your daily check-in stays open.
        </p>
      </div>
      {/* A link, not an open camera, so testers can still get back to an
          unfinished reading. */}
      {tester && (
        <Link href="/capture?again=1" className="card link-row">
          Take another set now (you’re a tester)
          <span aria-hidden="true">›</span>
        </Link>
      )}
      {/* Without this, leaving the form early would lose the reading for good,
          because retaking the photos to get back to it is no longer possible. */}
      {!error && readings.length === 0 && (
        <Link href={`/reading/${sessionId}`} className="card link-row">
          Finish the reading for these photos
          <span aria-hidden="true">›</span>
        </Link>
      )}
      <Link href="/you/shape" className="card link-row">
        Find your face shape
        <span aria-hidden="true">›</span>
      </Link>
      <Link href="/spot" className="card link-row">
        A pimple showed up? Check one spot
        <span aria-hidden="true">›</span>
      </Link>
      <Link href="/compare" className="card link-row">
        See your progress
        <span aria-hidden="true">›</span>
      </Link>
      {retake && <RetakePhotos sessionId={sessionId} />}
    </div>
  );
}

// Loads on its own, so the camera never waits for it.
async function PhotoTip() {
  const tip = await loadPhotoTip();
  if (!tip) return null;
  return (
    <details className="card photo-tip">
      <summary>{tip.title}</summary>
      <div className="routine-step">
        <TipDetails card={tip} />
      </div>
    </details>
  );
}

export default async function CapturePage({
  searchParams,
}: {
  searchParams: Promise<{ again?: string }>;
}) {
  // Anyone can type ?again=1, so the tester check happens here as well.
  const again = (await searchParams).again === "1" && (await isTester());
  const { session: last, error: lastError } = await lastFullSession();
  const reopens = photosReopenOn(last?.captured_at, await userTimeZone());

  if (last && reopens && !again) {
    return (
      <div className="app-shell">
        <PhotosDone
          sessionId={last.id}
          reopens={reopens}
          retake={canRetake(last.captured_at)}
        />
        <TabBar />
      </div>
    );
  }

  return (
    <div className="app-shell">
      {lastError && (
        <div className="container" style={{ paddingBottom: 0 }}>
          <LoadError error={lastError} />
        </div>
      )}
      <CaptureStudio
        ghosts={last ? await signPhotos(last.photos) : {}}
        prevLighting={last?.lighting_score ?? null}
        hasPrevSession={!!last}
        timeTip={
          <Suspense>
            <PhotoTip />
          </Suspense>
        }
      />
      <TabBar />
    </div>
  );
}
