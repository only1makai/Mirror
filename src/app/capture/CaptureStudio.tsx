"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ANGLES,
  ANGLE_LABEL,
  LIGHTING_WARN_THRESHOLD,
  PHOTO_BUCKET,
  type Angle,
} from "@/lib/types";
import {
  createSession,
  savePhotoRow,
  finalizeSession,
  discardSession,
} from "./actions";

type Capture = {
  url: string;
  blob: Blob;
  width: number;
  height: number;
  luminance: number;
};

const CHECKLIST = [
  "Natural light — face a window",
  "No flash",
  "Phone at eye level. Step back if you can: at arm’s length your nose looks wider than it is",
  "The same distance every week",
  "Neutral expression",
  "Post-shower, hair as you usually wear it",
];

// Mean relative luminance (0–255) of a bitmap, sampled small for speed.
function meanLuminance(canvas: HTMLCanvasElement): number {
  const s = document.createElement("canvas");
  s.width = 48;
  s.height = 64;
  const ctx = s.getContext("2d")!;
  ctx.drawImage(canvas, 0, 0, s.width, s.height);
  const { data } = ctx.getImageData(0, 0, s.width, s.height);
  let sum = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return sum / n;
}

// The browser's own words here are "Permission denied" at best, and a crash
// message when an in-app browser has no camera support at all.
function cameraProblem(e: unknown): string {
  if (!navigator.mediaDevices?.getUserMedia) {
    return "This browser can’t open the camera. Open Mirror in Safari or Chrome instead.";
  }
  switch (e instanceof Error ? e.name : "") {
    case "NotAllowedError":
      return "Mirror isn’t allowed to use your camera. Allow it for this site in your browser’s settings, then try again.";
    case "NotFoundError":
      return "No camera was found on this device.";
    case "NotReadableError":
      return "Another app may be using the camera. Close it, then try again.";
    default:
      return "The camera didn’t open.";
  }
}

export default function CaptureStudio({
  ghosts,
  prevLighting,
  hasPrevSession,
}: {
  ghosts: Partial<Record<Angle, string>>;
  prevLighting: number | null;
  hasPrevSession: boolean;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // A session whose save failed partway and hasn't been cleared yet.
  const unfinishedRef = useRef<string | null>(null);

  const [phase, setPhase] = useState<"checklist" | "capturing" | "saving">(
    hasPrevSession ? "capturing" : "checklist",
  );
  const [angle, setAngle] = useState<Angle>("front");
  const [captures, setCaptures] = useState<Partial<Record<Angle, Capture>>>({});
  const [mirror, setMirror] = useState(true);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [ghostVisible, setGhostVisible] = useState(true);
  const [camError, setCamError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string>("");

  // Bumped by "Try again" and by returning to the page, to reopen the camera.
  const [cameraAttempt, setCameraAttempt] = useState(0);

  useEffect(() => {
    if (phase !== "capturing") return;
    // The camera can finish opening after this effect has been torn down (a
    // quick flip, or leaving the page). Without this check that late stream
    // would replace the wanted one, or stay on with nothing showing it.
    let cancelled = false;

    async function startCamera() {
      setCamError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (e) {
        if (cancelled) return;
        setCamError(cameraProblem(e));
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [phase, facing, cameraAttempt]);

  // Phones can pause the preview or end the stream when the screen locks or
  // the user switches apps, and neither comes back by itself.
  useEffect(() => {
    if (phase !== "capturing") return;
    function onVisible() {
      const stream = streamRef.current;
      // No stream means it is still opening, or it failed and shows its error.
      if (document.visibilityState !== "visible" || !stream) return;
      if (stream.getVideoTracks().some((t) => t.readyState === "live")) {
        videoRef.current?.play().catch(() => {});
      } else {
        setCameraAttempt((n) => n + 1);
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [phase]);

  function shoot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0);
    const luminance = meanLuminance(canvas);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setCaptures((c) => ({
          ...c,
          [angle]: { url, blob, width: canvas.width, height: canvas.height, luminance },
        }));
      },
      "image/jpeg",
      0.9,
    );
  }

  function retake(a: Angle) {
    setCaptures((c) => {
      const next = { ...c };
      if (next[a]) URL.revokeObjectURL(next[a]!.url);
      delete next[a];
      return next;
    });
    setAngle(a);
  }

  const allCaptured = ANGLES.every((a) => captures[a]);
  const front = captures.front;
  const lightingDelta =
    front && prevLighting != null
      ? Math.abs(front.luminance - prevLighting)
      : null;
  const lightingWarn =
    lightingDelta != null && lightingDelta > LIGHTING_WARN_THRESHOLD;

  async function save() {
    setPhase("saving");
    setSaveError(null);
    setProgress("Creating session…");

    // A server action rejects when the connection drops, so every call is
    // inside the try. Outside it, a lost connection left this screen on
    // "Creating session…" for good, and reloading threw the photos away.
    try {
      if (unfinishedRef.current) {
        const cleared = await discardSession(unfinishedRef.current);
        if (!cleared.ok) throw new Error(cleared.error);
        unfinishedRef.current = null;
      }
      const created = await createSession();
      if (!created.ok) {
        setSaveError(created.error);
        setPhase("capturing");
        return;
      }
      const { sessionId, userId } = created;
      unfinishedRef.current = sessionId;
      const supabase = createClient();

      for (const a of ANGLES) {
        const cap = captures[a]!;
        setProgress(`Uploading ${ANGLE_LABEL[a]}…`);
        const path = `${userId}/${sessionId}/${a}.jpg`;
        const { error: upErr } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, cap.blob, { contentType: "image/jpeg", upsert: true });
        if (upErr) throw new Error(`Upload (${a}): ${upErr.message}`);

        const rowRes = await savePhotoRow(
          sessionId,
          a,
          path,
          cap.width,
          cap.height,
        );
        if (!rowRes.ok) throw new Error(`Save row (${a}): ${rowRes.error}`);
      }
      setProgress("Finishing…");
      unfinishedRef.current = null;
      // Only the lighting comparison depends on this. The photos are already
      // saved, so its failure must not throw them away.
      await finalizeSession(sessionId, front ? front.luminance : null).catch(
        () => {},
      );
      streamRef.current?.getTracks().forEach((t) => t.stop());
      // Straight into the reading form, which reads these three photos and
      // pre-fills itself. The session and its photos are already saved by
      // this point, so a failure over there costs the user a form to fill in
      // by hand, never the capture they just took.
      router.push(`/reading/${sessionId}`);
    } catch (e) {
      console.error("capture save failed", e);
      // Offline, this fails too. The ref keeps the id, so the next try clears
      // the half-saved session before starting a new one.
      if (unfinishedRef.current) {
        const cleared = await discardSession(unfinishedRef.current).catch(
          () => ({ ok: false }),
        );
        if (cleared.ok) unfinishedRef.current = null;
      }
      setSaveError(
        "Your photos didn’t save. They’re still here, so check your connection and tap Save session again.",
      );
      setPhase("capturing");
      // The message is at the top of the page, and the button at the bottom.
      window.scrollTo({ top: 0 });
    }
  }

  if (phase === "checklist") {
    return (
      <div className="container">
        <h1>Scan</h1>
        <p className="muted">
          Same setup every time is the whole trick. Run through this once:
        </p>
        <div className="card">
          <ul className="checklist">
            {CHECKLIST.map((c) => (
              <li key={c}>
                <span style={{ color: "var(--accent)" }}>○</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
        <button className="btn" onClick={() => setPhase("capturing")}>
          I'm set up — open camera
        </button>
      </div>
    );
  }

  const current = captures[angle];

  return (
    <div className="container">
      <h1>Scan</h1>

      {lightingWarn && (
        <div className="banner warn">
          Lighting looks different from your last session (luminance shifted{" "}
          {Math.round(lightingDelta!)} pts). Move toward similar light for a
          cleaner comparison.
        </div>
      )}
      {camError && (
        <div className="banner danger">
          {camError}
          <button
            className="btn ghost"
            style={{ marginTop: 10 }}
            onClick={() => setCameraAttempt((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {saveError && <div className="banner danger">{saveError}</div>}

      <div className="angle-tabs">
        {ANGLES.map((a) => (
          <button
            key={a}
            className={
              captures[a] ? "done" : a === angle ? "current" : ""
            }
            onClick={() => setAngle(a)}
          >
            {captures[a] ? "✓ " : ""}
            {ANGLE_LABEL[a]}
          </button>
        ))}
      </div>

      <div className="camera-stage">
        {/* Stays mounted under a taken photo. Unmounting it dropped the live
            stream, so the next angle opened blank until the camera was flipped. */}
        <video
          ref={videoRef}
          playsInline
          muted
          style={{ transform: mirror ? "scaleX(-1)" : "none" }}
        />
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.url} alt={`${angle} capture`} />
        ) : (
          ghostVisible &&
          ghosts[angle] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="ghost-overlay"
              src={ghosts[angle]}
              alt="Previous session alignment guide"
              style={{ opacity: 0.4, transform: mirror ? "scaleX(-1)" : "none" }}
            />
          )
        )}
      </div>

      {!current && (
        <div className="row" style={{ marginTop: 10 }}>
          {ghosts[angle] && (
            <button
              className="btn ghost"
              onClick={() => setGhostVisible((v) => !v)}
            >
              {ghostVisible ? "Hide guide" : "Show guide"}
            </button>
          )}
          <button
            className="btn ghost"
            onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          >
            Flip camera
          </button>
          <button className="btn ghost" onClick={() => setMirror((m) => !m)}>
            {mirror ? "Unmirror" : "Mirror"}
          </button>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        {current ? (
          <div className="row">
            <button className="btn secondary" onClick={() => retake(angle)}>
              Retake
            </button>
            {(() => {
              const nextAngle = ANGLES.find((a) => !captures[a]);
              if (nextAngle && nextAngle !== angle) {
                return (
                  <button className="btn" onClick={() => setAngle(nextAngle)}>
                    Next: {ANGLE_LABEL[nextAngle]}
                  </button>
                );
              }
              return null;
            })()}
          </div>
        ) : (
          <button className="btn" onClick={shoot} disabled={!!camError}>
            Capture {ANGLE_LABEL[angle]}
          </button>
        )}
      </div>

      {allCaptured && (
        <button
          className="btn"
          style={{ marginTop: 12 }}
          onClick={save}
          disabled={phase === "saving"}
        >
          {phase === "saving" ? (
            <>
              <span className="spinner" /> {progress}
            </>
          ) : (
            "Save session"
          )}
        </button>
      )}

      <p className="muted" style={{ marginTop: 14 }}>
        {hasPrevSession
          ? "The faint overlay is your last session. Match its size too, so you stand at the same distance every week. If that was at arm’s length, step back this time and keep the new distance: up close, your nose looks wider than it is."
          : "Step back from the phone if you can, and remember where you stood. Next time a faint overlay of these photos helps you match it."}
      </p>
    </div>
  );
}
