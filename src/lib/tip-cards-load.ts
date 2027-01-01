import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  GENTLE_START,
  PRODUCT_COLUMNS,
  type RoutineSettings,
  type RoutineStep,
} from "@/lib/routine";
import type { TipCard } from "@/lib/tip-cards";
import type { WeekAnswer } from "@/lib/one-thing";

async function cards(teeth: boolean) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reference_tip_cards")
    .select(`*, product:reference_products(${PRODUCT_COLUMNS})`)
    .eq("is_offered", true)
    .filter("topic", teeth ? "eq" : "neq", "teeth")
    .order("card_order")
    .order("id");
  return { cards: (data ?? []) as unknown as TipCard[], error };
}

// Everything except teeth, which nobody sees without asking for it.
export const loadCards = () => cards(false);
export const loadTeethCards = () => cards(true);

// The one shown with the camera.
export async function loadPhotoTip() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reference_tip_cards")
    .select("*")
    .eq("id", "photo_time")
    .eq("is_offered", true)
    .maybeSingle();
  // Taking photos doesn't depend on it, so a failed load only leaves it out.
  if (error) console.error("photo tip load failed", error);
  return data as TipCard | null;
}

// What the weekly pick needs beyond what Today already loads.
export async function loadForOneThing() {
  const supabase = await createClient();
  const [answers, settings, reading, treatments] = await Promise.all([
    supabase.from("weekly_answers").select("session_id, card_id, answer"),
    supabase
      .from("routine_settings")
      .select("effort, helps_with")
      .maybeSingle(),
    supabase
      .from("readings")
      .select("skin_type_id, skin_is_sensitive")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("reference_routine_steps")
      .select("*")
      .eq("area", "skin")
      .not("helps_with", "is", null)
      .order("step_order"),
  ]);
  return {
    answers: (answers.data ?? []) as WeekAnswer[],
    settings: (settings.data as RoutineSettings | null) ?? GENTLE_START,
    skinTypeId: (reading.data?.skin_type_id ?? null) as string | null,
    isSensitive: !!reading.data?.skin_is_sensitive,
    treatments: (treatments.data ?? []) as RoutineStep[],
    error:
      answers.error ?? settings.error ?? reading.error ?? treatments.error,
  };
}
