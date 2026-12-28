"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import type { Cowlick, Feature, Thickness, Verdict } from "@/lib/hair/pick";

export type Result = { ok: true } | { ok: false; error: string };

// Values are checked by the foreign keys and CHECK constraints in
// 0006_haircuts.sql, so a bad one is refused by the database, not saved.
export type HairAnswers = {
  hair_type_id: string;
  thickness: Thickness;
  styling_minutes: number;
  cowlicks: Cowlick[];
  likes: Feature[];
  nevers: Feature[];
};

function done(error: { message: string } | null): Result {
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/you");
  revalidatePath("/you/hair");
  revalidatePath("/you/barber");
  // These read the face shape, which can be corrected on the hair card.
  revalidatePath("/you/beard");
  revalidatePath("/you/glasses");
  return { ok: true };
}

async function signedIn() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const NOT_SIGNED_IN: Result = { ok: false, error: "You are not signed in." };

// Names each column, so the face shape correction and the chosen barber
// photos on the same row survive.
export async function saveHairAnswers(a: HairAnswers): Promise<Result> {
  const { supabase, user } = await signedIn();
  if (!user) return NOT_SIGNED_IN;
  const { error } = await supabase.from("hair_profiles").upsert(
    {
      user_id: user.id,
      hair_type_id: a.hair_type_id,
      thickness: a.thickness,
      styling_minutes: a.styling_minutes,
      cowlicks: a.cowlicks,
      likes: a.likes,
      nevers: a.nevers,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  return done(error);
}

async function updateProfile(patch: Record<string, unknown>): Promise<Result> {
  const { supabase, user } = await signedIn();
  if (!user) return NOT_SIGNED_IN;
  // single() turns "no row matched" into an error instead of a silent success.
  const { error } = await supabase
    .from("hair_profiles")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .select("user_id")
    .single();
  return done(error);
}

export async function setHairType(id: string): Promise<Result> {
  return updateProfile({ hair_type_id: id });
}

export async function setThickness(thickness: Thickness): Promise<Result> {
  return updateProfile({ thickness });
}

// Null is "not sure". This leaves the reading alone: a reading records what
// was said about one set of photos, and its form is its only writer.
export async function setFaceShape(id: string | null): Promise<Result> {
  return updateProfile({
    face_shape_id: id,
    face_shape_set_at: new Date().toISOString(),
  });
}

export async function setBarberPhotos(sessionId: string): Promise<Result> {
  return updateProfile({ barber_session_id: sessionId });
}

// No date means today, in the user's own time zone.
export async function addHaircut(
  haircutId: string,
  cutOn?: string,
): Promise<Result> {
  const { supabase, user } = await signedIn();
  if (!user) return NOT_SIGNED_IN;
  const today = dayIn(await userTimeZone());
  if (cutOn && cutOn > today) {
    return { ok: false, error: "That date hasn’t happened yet." };
  }
  const { error } = await supabase
    .from("haircuts")
    .insert({ user_id: user.id, haircut_id: haircutId, cut_on: cutOn || today });
  return done(error);
}

export async function setVerdict(
  id: string,
  verdict: Verdict,
  note: string,
): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase
    .from("haircuts")
    .update({ verdict, note: note.trim().slice(0, 200) || null })
    .eq("id", id)
    .select("id")
    .single();
  return done(error);
}

export async function removeHaircut(id: string): Promise<Result> {
  const { supabase } = await signedIn();
  const { error } = await supabase
    .from("haircuts")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  return done(error);
}
