// The browser's own words here are "Permission denied" at best, and a crash
// message when an in-app browser has no camera support at all.
export function cameraProblem(e: unknown): string {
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
