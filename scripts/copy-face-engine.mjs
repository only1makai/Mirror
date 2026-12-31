// Puts the face finder's engine where the browser can fetch it from Mirror's
// own site. It runs before every build and `npm run dev`. The files are 9.8 MB
// and come with the npm package, so they are copied, not committed.
import { cpSync, mkdirSync, readFileSync } from "node:fs";

const from = new URL("../node_modules/@mediapipe/tasks-vision/", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", from), "utf8"));

// The version is in the address, so browsers can keep the files for good.
const to = new URL(`../public/face/${version}/`, import.meta.url);
mkdirSync(to, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  cpSync(new URL(`wasm/${file}`, from), new URL(file, to));
}
