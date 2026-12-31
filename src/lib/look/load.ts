import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Verdict } from "@/lib/hair/pick";
import type { BeardNever, BeardStyle, Coverage } from "./beard";
import { inPlay } from "./picks";

export type GlassesProblem = "slides" | "pinches" | "cheeks" | "strong_lenses";
export type Height = "shorter" | "between" | "taller";

export type LookProfile = {
  beard_coverage: Coverage | null;
  weekly_trims: number | null;
  beard_nevers: BeardNever[];
  glasses_problems: GlassesProblem[];
  height: Height | null;
};

export type LookTip = {
  id: string;
  card: "facial_hair" | "brows" | "lashes" | "glasses" | "height";
  kind: "tip" | "skip" | "myth" | "doctor";
  title: string;
  body: string;
  basis: string;
  source_url: string;
  eye_warning: string | null;
  face_shape_id: string | null;
  glasses_problem: GlassesProblem | null;
  height: Height | null;
};

export type BeardTrial = {
  id: string;
  style_id: string;
  started_on: string;
  created_at: string;
  verdict: Verdict | null;
  note: string | null;
};

export async function loadTips(cards: LookTip["card"][]) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reference_look_tips")
    .select("*")
    .in("card", cards)
    .order("tip_order")
    .order("id");
  return { tips: (data ?? []) as LookTip[], error };
}

// Read apart from the rest of the row, so a problem here can't take the other
// cards down with it.
export async function loadTeethSwitch() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("look_profiles")
    .select("show_teeth")
    .maybeSingle();
  return { on: data?.show_teeth === true, error };
}

export async function loadLookProfile() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("look_profiles")
    .select(
      "beard_coverage, weekly_trims, beard_nevers, glasses_problems, height",
    )
    .maybeSingle();
  return { profile: data as LookProfile | null, error };
}

// The facial hair the user is going with, if any.
export async function loadBeardPick() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("beard_trials")
    .select("started_on, verdict, style:reference_beard_styles(*)")
    .order("started_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1);
  const trials = (data ?? []) as unknown as (Pick<
    BeardTrial,
    "started_on" | "verdict"
  > & { style: BeardStyle })[];
  return { style: inPlay(trials)?.style ?? null, error };
}
