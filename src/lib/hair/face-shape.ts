export type ShapeScan = {
  saved_at: string;
  face_shape_primary_id: string;
  face_shape_secondary_id: string | null;
};

// The user's own word beats a photo's, and their latest word beats an earlier
// one: a tap on the hair card, a face shape scan they saved, or a shape chosen
// by hand after weekly photos. A shape those photos only suggested never
// undoes it.
export function currentFaceShapes(
  profile: {
    face_shape_id: string | null;
    face_shape_set_at: string | null;
  } | null,
  reading: {
    created_at: string;
    face_shape_primary_id: string | null;
    face_shape_secondary_id: string | null;
    face_shape_source: "model" | "manual" | null;
  } | null,
  scan: ShapeScan | null,
): string[] {
  const fromReading = [
    reading?.face_shape_primary_id,
    reading?.face_shape_secondary_id,
  ];
  const said: { at: string; shapes: (string | null | undefined)[] }[] = [];
  if (profile?.face_shape_set_at) {
    said.push({ at: profile.face_shape_set_at, shapes: [profile.face_shape_id] });
  }
  if (scan) {
    said.push({
      at: scan.saved_at,
      shapes: [scan.face_shape_primary_id, scan.face_shape_secondary_id],
    });
  }
  if (reading?.face_shape_source === "manual" && reading.face_shape_primary_id) {
    said.push({ at: reading.created_at, shapes: fromReading });
  }
  said.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (said[0]?.shapes ?? fromReading).filter((id) => id != null);
}
