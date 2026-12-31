"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { openTimerCues, type TimerCues } from "@/app/capture/timer-cues";
import { cameraProblem } from "@/lib/camera";
import { formatDay } from "@/lib/day";
import { nameIn } from "@/lib/shape/words";
import type { Option } from "@/lib/hair/load";
import { loadEngine, look } from "@/lib/shape/engine";
import {
  LOOKED_AWAY,
  findMarks,
  middle,
  problemWith,
  proportionsOf,
  type Marks,
  type Moves,
  type Problem,
} from "@/lib/shape/measure";
import Choices from "../hair/Choices";
import { useSave } from "../hair/useSave";
import CheckDots, { cutOut, type Shot } from "./CheckDots";
import ShapeResult from "./ShapeResult";
import { saveShapeScan } from "./actions";

export type EarlierScan = {
  scanned_on: string;
  face_shape_primary_id: string;
  face_shape_secondary_id: string | null;
  source: "scan" | "manual";
};

const PHOTOS = 5;
// A rest between looks, so a slower phone can still draw the picture.
const PAUSE_MS = 120;
// Frames in a row that must pass, so a photo isn't taken mid-movement.
const STEADY_FRAMES = 2;

const SAY: Record<Problem, string> = {
  aside: "Move to the middle",
  close: "Step back",
  turned: "Face the phone",
  nodding: "Chin level, phone at eye height",
  smiling: "Relax your face",
  mouth: "Close your mouth",
};
const NO_FACE = "Looking for your face";
const LOOK_AWAY = "Got it. Look to one side";

const CHECKLIST = [
  "Prop your phone up at eye level, somewhere bright",
  "Step back about 5 feet. Up close, a camera makes a face look longer",
  "Push your hair all the way back, off your forehead and jaw",
  "Glasses off, face relaxed",
  "Sound on: it beeps for each photo, so there’s nothing to tap",
];

export default function FaceScan({
  shapes,
  earlier,
}: {
  shapes: Option[];
  earlier: EarlierScan | null;
}) {
  const [phase, setPhase] = useState<
    "start" | "camera" | "check" | "result" | "pick"
  >("start");
  const [problem, setProblem] = useState<string | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const [marks, setMarks] = useState<Marks[]>([]);
  const [moves, setMoves] = useState<Moves>({});
  const cuesRef = useRef<TimerCues | null>(null);

  const closeCues = useCallback(() => {
    cuesRef.current?.close();
    cuesRef.current = null;
  }, []);

  const stop = useCallback(
    (message: string | null) => {
      closeCues();
      setProblem(message);
      setPhase("start");
    },
    [closeCues],
  );

  const finish = useCallback(
    (shots: Shot[]) => {
      closeCues();
      // Show the most typical photo to check, not an odd one out.
      const lengths = shots.map((s) => proportionsOf(s.marks).length);
      const typical = middle(lengths);
      setShot(shots[lengths.indexOf(typical)]);
      setMarks(shots.map((s) => s.marks));
      setMoves({});
      setPhase("check");
      window.scrollTo({ top: 0 });
    },
    [closeCues],
  );

  function start() {
    // Has to come from this tap, or an iPhone won't let the page beep.
    cuesRef.current = openTimerCues();
    setProblem(null);
    setPhase("camera");
  }

  if (phase === "camera") {
    return <Camera cues={cuesRef} onDone={finish} onStop={stop} />;
  }

  if (phase === "check" && shot) {
    return (
      <CheckDots
        shot={shot}
        moves={moves}
        onMove={setMoves}
        onDone={() => {
          setPhase("result");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (phase === "result") {
    return (
      <ShapeResult
        photos={marks}
        moves={moves}
        shapes={shapes}
        earlier={earlier}
        onCheckAgain={() => setPhase("check")}
        onScanAgain={() => stop(null)}
      />
    );
  }

  if (phase === "pick") {
    return <Pick shapes={shapes} onBack={() => setPhase("start")} />;
  }

  return (
    <>
      {problem && (
        <div className="banner danger" role="alert">
          {problem}
        </div>
      )}
      <p className="muted" style={{ marginTop: 0 }}>
        Five quick photos, then you check three dots. It describes your face. It
        doesn’t rate it.
      </p>
      {earlier && (
        <p className="muted">
          On {formatDay(earlier.scanned_on)} you saved{" "}
          {nameIn(shapes, earlier.face_shape_primary_id)}.
        </p>
      )}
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
      <button className="btn" onClick={start}>
        Start the scan
      </button>
      <button
        className="btn ghost"
        style={{ marginTop: 10 }}
        onClick={() => setPhase("pick")}
      >
        I know my shape
      </button>
      <p className="muted" style={{ marginTop: 14 }}>
        These photos are measured on your phone, never sent anywhere, and gone
        when you leave this page. The first scan downloads about 7 MB.
      </p>
    </>
  );
}

function Camera({
  cues,
  onDone,
  onStop,
}: {
  cues: React.RefObject<TimerCues | null>;
  onDone: (shots: Shot[]) => void;
  onStop: (message: string | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [say, setSay] = useState("Getting ready");
  const [taken, setTaken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    const frame = document.createElement("canvas");
    const shots: Shot[] = [];
    // The next photo waits for the head to move and come back. Five photos of
    // one held pose would all share its mistake.
    let ready = true;
    let steady = 0;

    function step(engine: FaceLandmarker) {
      const video = videoRef.current;
      if (cancelled || !video) return;
      if (video.videoWidth) {
        frame.width = video.videoWidth;
        frame.height = video.videoHeight;
        frame.getContext("2d")!.drawImage(video, 0, 0);
        const seen = look(engine, frame);

        if (!ready) {
          // Turned far enough, a face can't be found at all. That counts.
          if (!seen || Math.abs(seen.turn) > LOOKED_AWAY) {
            ready = true;
            cues.current?.tick();
            setSay("Now back to the phone");
          }
        } else {
          const wrong = seen && problemWith(seen);
          steady = seen && !wrong ? steady + 1 : 0;
          if (seen && steady >= STEADY_FRAMES) {
            shots.push(cutOut(frame, findMarks(seen.mesh)));
            cues.current?.shutter();
            setTaken(shots.length);
            if (shots.length === PHOTOS) {
              onDone(shots);
              return;
            }
            ready = false;
            steady = 0;
            setSay(LOOK_AWAY);
          } else if (!seen) {
            // Right after looking away there's no face yet, so keep saying
            // where to look.
            setSay((s) => (s === "Now back to the phone" ? s : NO_FACE));
          } else {
            setSay(wrong ? SAY[wrong] : "Hold still");
          }
        }
      }
      timer = setTimeout(() => step(engine), PAUSE_MS);
    }

    async function run() {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1080 },
            height: { ideal: 1440 },
          },
          audio: false,
        });
        if (cancelled) {
          opened.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = opened;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play().catch(() => {});
      } catch (e) {
        if (!cancelled) onStop(cameraProblem(e));
        return;
      }
      try {
        const engine = await loadEngine();
        if (cancelled) return;
        step(engine);
      } catch (e) {
        console.error("face scan failed to start", e);
        if (!cancelled) {
          onStop(
            "The face finder didn’t load. Check your connection and try again, or tap “I know my shape”.",
          );
        }
      }
    }
    run();

    // A phone pauses the camera when the app is left, so start fresh.
    function onHidden() {
      if (document.visibilityState === "hidden") {
        onStop("The scan stopped because you left the app. Start it again when you’re ready.");
      }
    }
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [cues, onDone, onStop]);

  // Leaving the page mid-scan ends the beeps and lets the screen lock again.
  useEffect(() => {
    const box = cues;
    return () => box.current?.close();
  }, [cues]);

  return (
    <>
      <div className="camera-stage">
        <video
          ref={videoRef}
          playsInline
          muted
          style={{ transform: "scaleX(-1)" }}
        />
        <div className="timer-count">
          <strong className="scan-say" role="status">
            {say}
          </strong>
          <span>
            {taken} of {PHOTOS}
          </span>
        </div>
        {taken > 0 && <div key={taken} className="timer-flash" />}
      </div>
      <button
        className="btn secondary"
        style={{ marginTop: 12 }}
        onClick={() => onStop(null)}
      >
        Stop
      </button>
    </>
  );
}

function Pick({ shapes, onBack }: { shapes: Option[]; onBack: () => void }) {
  const router = useRouter();
  const { busy, error, save } = useSave();
  return (
    <>
      <div className="card">
        <Choices
          label="Your face shape. This saves when you tap it."
          options={shapes.map((s) => ({ value: s.id, label: s.display_name }))}
          on={[]}
          disabled={busy}
          onTap={async (first) => {
            const ok = await save(() =>
              saveShapeScan({ first, second: null, source: "manual" }),
            );
            if (ok) router.push("/you");
          }}
        />
        {error && (
          <div className="banner danger" role="alert">
            That didn’t save: {error}
          </div>
        )}
      </div>
      <button className="btn ghost" onClick={onBack}>
        Back
      </button>
    </>
  );
}
