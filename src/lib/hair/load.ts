import "server-only";
import { createClient } from "@/lib/supabase/server";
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
};

// The user's own word beats a photo's. A shape corrected on the hair card
// stays until they correct it again or choose a shape by hand on a later scan;
// a shape a later scan only suggested never undoes it.
function currentFaceShapes(
  profile: HairProfile | null,
  reading: Reading | null,
): string[] {
  const setAt = profile?.face_shape_set_at;
  const chosenSince =
    !!setAt &&
    reading?.face_shape_source === "manual" &&
    !!reading.face_shape_primary_id &&
    Date.parse(reading.created_at) > Date.parse(setAt);

  if (setAt && !chosenSince) {
    return profile!.face_shape_id ? [profile!.face_shape_id] : [];
  }
  return [
    reading?.face_shape_primary_id,
    reading?.face_shape_secondary_id,
  ].filter((id) => id != null);
}

// Everything the You tab knows about hair and face shape, read once.
export async function loadHair() {
  const supabase = await createClient();

  const [profile, reading, haircuts, cuts, advice, faceShapes, hairTypes] =
    await Promise.all([
      supabase.from("hair_profiles").select("*").maybeSingle(),
      supabase
        .from("readings")
        .select(
          "created_at, face_shape_primary_id, face_shape_secondary_id, " +
            "face_shape_source, hair_type_id",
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
    ]);

  const p = profile.data as HairProfile | null;
  const r = reading.data as Reading | null;
  const shapes = currentFaceShapes(p, r);

  return {
    error:
      [profile, reading, haircuts, cuts, advice, faceShapes, hairTypes].find(
        (q) => q.error,
      )?.error ?? null,
    profile: p,
    hasReading: !!r,
    hairTypeId: p?.hair_type_id ?? r?.hair_type_id ?? null,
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
