import "server-only";
import { createClient } from "@/lib/supabase/server";
import { currentFaceShapes, type ShapeScan } from "./face-shape";
import type {
  Advice,
  Answers,
  Cowlick,
  Cut,
  Feature,
  PastCut,
  Thickness,
} from "./pick";

export type Option = { id: string; display_name: string };

export type HairProfile = {
  hair_type_id: string;
  thickness: Thickness;
  styling_minutes: number;
  cowlicks: Cowlick[];
  likes: Feature[];
  nevers: Feature[];
  face_shape_id: string | null;
  face_shape_set_at: string | null;
  barber_session_id: string | null;
};

export type Haircut = PastCut & { id: string; note: string | null };

type Reading = {
  created_at: string;
  face_shape_primary_id: string | null;
  face_shape_secondary_id: string | null;
  face_shape_source: "model" | "manual" | null;
  hair_type_id: string | null;
  hair_thickness: Thickness | null;
};

// Everything the You tab knows about hair and face shape, read once.
export async function loadHair() {
  const supabase = await createClient();

  const [profile, reading, haircuts, cuts, advice, faceShapes, hairTypes, scan] =
    await Promise.all([
      supabase.from("hair_profiles").select("*").maybeSingle(),
      supabase
        .from("readings")
        .select(
          "created_at, face_shape_primary_id, face_shape_secondary_id, " +
            "face_shape_source, hair_type_id, hair_thickness",
        )
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("haircuts")
        .select("id, haircut_id, cut_on, verdict, note, created_at")
        .order("cut_on", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("reference_haircuts").select("*").order("display_name"),
      supabase.from("reference_haircut_advice").select("*").order("id"),
      supabase
        .from("reference_face_shapes")
        .select("id, display_name")
        .order("id"),
      supabase
        .from("reference_hair_types")
        .select("id, display_name")
        .order("id"),
      supabase
        .from("face_shape_scans")
        .select("saved_at, face_shape_primary_id, face_shape_secondary_id")
        .order("scanned_on", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const p = profile.data as HairProfile | null;
  const r = reading.data as Reading | null;
  const shapes = currentFaceShapes(p, r, scan.data as ShapeScan | null);

  return {
    error:
      [profile, reading, haircuts, cuts, advice, faceShapes, hairTypes, scan].find(
        (q) => q.error,
      )?.error ?? null,
    profile: p,
    hasReading: !!r,
    hasShapeScan: !!scan.data,
    hairTypeId: p?.hair_type_id ?? r?.hair_type_id ?? null,
    readingThickness: r?.hair_thickness ?? null,
    // Named on the hair questions, so nobody takes a pre-filled answer for
    // something they said there.
    fromReading: [
      r?.hair_type_id && "your hair type",
      r?.hair_thickness && "how thick it is",
    ].filter((x): x is string => !!x),
    faceShapeIds: shapes,
    answers: p && toAnswers(p, shapes),
    haircuts: (haircuts.data ?? []) as Haircut[],
    cuts: (cuts.data ?? []) as Cut[],
    advice: (advice.data ?? []) as Advice[],
    faceShapes: (faceShapes.data ?? []) as Option[],
    hairTypes: (hairTypes.data ?? []) as Option[],
  };
}

function toAnswers(p: HairProfile, faceShapes: string[]): Answers {
  return {
    hairType: p.hair_type_id,
    thickness: p.thickness,
    stylingMinutes: p.styling_minutes,
    cowlicks: p.cowlicks,
    likes: p.likes,
    nevers: p.nevers,
    faceShapes,
  };
}

export function nameOf(options: Option[], id: string | null): string | null {
  return options.find((o) => o.id === id)?.display_name ?? null;
}
