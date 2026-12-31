import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import type { Look, Point } from "@/lib/shape/measure";

// Finds the face, on this device. The files come from Mirror's own site and no
// photo leaves the phone. The library is pinned to 0.10.21 because later
// versions (1.x) report usage to Google. Check for that before upgrading.
// Both addresses carry a version, so a browser downloads each file once.
export const ENGINE = "/face/0.10.21";
const MODEL = "/face/face_landmarker-v1.task";

let loading: Promise<FaceLandmarker> | null = null;

export function loadEngine(): Promise<FaceLandmarker> {
  loading ??= (async () => {
    // Loaded on demand, so only the scan page pays for the download.
    const { FaceLandmarker } = await import("@mediapipe/tasks-vision");
    return FaceLandmarker.createFromOptions(
      {
        wasmLoaderPath: `${ENGINE}/vision_wasm_internal.js`,
        wasmBinaryPath: `${ENGINE}/vision_wasm_internal.wasm`,
      },
      {
        baseOptions: {
          modelAssetPath: MODEL,
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      },
    );
  })();
  // A failed download must not be remembered, or "Try again" can't work.
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

const CLOSE_UP = 640;
// The close-up is this many face lengths across.
const CLOSE_UP_ROOM = 1.6;
// Cheekbone width in centimetres and the picture's long side at that distance
// for a typical phone camera. Good enough for "step back", nothing finer.
const CHEEKS_CM = 14;
const FOCAL = 0.816;

const DEGREES = 180 / Math.PI;

type Source = HTMLCanvasElement;

function crop(
  from: Source,
  centre: Point,
  size: number,
  angle: number,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = CLOSE_UP;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ccc";
  ctx.fillRect(0, 0, CLOSE_UP, CLOSE_UP);
  ctx.imageSmoothingQuality = "high";
  ctx.translate(CLOSE_UP / 2, CLOSE_UP / 2);
  ctx.scale(CLOSE_UP / size, CLOSE_UP / size);
  ctx.rotate(-angle);
  ctx.translate(-centre.x, -centre.y);
  ctx.drawImage(from, 0, 0);
  return c;
}

// Looks twice. A face a few steps away is small in the picture, and measured
// straight from it the length came out about 10% off. So the first look only
// finds the face, and the second measures a level close-up of it.
export function look(engine: FaceLandmarker, from: Source): Look | null {
  const { width, height } = from;
  let rough: Point[] | undefined = engine
    .detect(from)
    .faceLandmarks[0]?.map((p) => ({ x: p.x * width, y: p.y * height }));

  if (!rough) {
    // Too small to find in the whole picture, so try the middle of it.
    const size = Math.min(width, height) / 2;
    const left = (width - size) / 2;
    const top = (height - size) / 2;
    rough = engine
      .detect(crop(from, { x: width / 2, y: height / 2 }, size, 0))
      .faceLandmarks[0]?.map((p) => ({
        x: left + p.x * size,
        y: top + p.y * size,
      }));
    if (!rough) return null;
  }

  const [top, chin, a, b] = [rough[10], rough[152], rough[234], rough[454]];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const centre = { x: (top.x + chin.x) / 2, y: (top.y + chin.y) / 2 };
  const size =
    Math.max(
      Math.hypot(top.x - chin.x, top.y - chin.y),
      Math.hypot(a.x - b.x, a.y - b.y),
    ) * CLOSE_UP_ROOM;

  const close = engine.detect(crop(from, centre, size, angle));
  const found = close.faceLandmarks[0];
  if (!found) return null;

  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const mesh = found.map((p) => {
    const u = (p.x - 0.5) * size;
    const v = (p.y - 0.5) * size;
    return { x: centre.x + u * cos - v * sin, y: centre.y + u * sin + v * cos };
  });

  const face = new Map(
    close.faceBlendshapes[0].categories.map((c) => [c.categoryName, c.score]),
  );
  const m = close.facialTransformationMatrixes[0].data;
  const cheeks = Math.hypot(
    mesh[234].x - mesh[454].x,
    mesh[234].y - mesh[454].y,
  );
  return {
    mesh,
    turn: Math.atan2(m[8], m[10]) * DEGREES,
    nod: Math.asin(Math.max(-1, Math.min(1, -m[9]))) * DEGREES,
    smile:
      ((face.get("mouthSmileLeft") ?? 0) + (face.get("mouthSmileRight") ?? 0)) /
      2,
    mouthOpen: face.get("jawOpen") ?? 0,
    aside: centre.x / width - 0.5,
    distance: (FOCAL * Math.max(width, height) * CHEEKS_CM) / cheeks,
  };
}
