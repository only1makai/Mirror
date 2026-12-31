import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { READING_MODEL_VERSION } from "@/lib/anthropic";
import { loadHair } from "@/lib/hair/load";
import { loadVocabularies } from "@/lib/vision/reference";
import LoadError from "@/components/LoadError";
import TabBar from "@/components/TabBar";
import ReadingForm from "./ReadingForm";

export const dynamic = "force-dynamic";

export default async function ReadingPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();

  // RLS scopes this to the signed-in user, so a session id belonging to
  // someone else comes back empty and 404s like any other unknown id.
  const { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select("id, captured_at")
    .eq("id", sessionId)
    .maybeSingle();

  // "Not found" would tell the user their photos are gone.
  if (sessionError) {
    return (
      <div className="app-shell">
        <div className="container">
          <h1>Reading</h1>
          <LoadError error={sessionError} />
        </div>
        <TabBar />
      </div>
    );
  }
  if (!session) notFound();

  // The vocabularies drive every dropdown, and they are read here rather than
  // shipped as constants for the same reason the schema builder reads them:
  // they are foreign keys, and the live table is the only version that is
  // guaranteed to still be true.
  const vocab = await loadVocabularies();

  // One reading per session is the intent. If one already exists, say so
  // instead of quietly creating a second.
  // limit(1), not maybeSingle(): that reports two readings as an error, which
  // read as none and offered to make a third.
  const { data: existing, error: existingError } = await supabase
    .from("readings")
    .select("id")
    .eq("session_id", sessionId)
    .limit(1);
  if (existingError) throw new Error(existingError.message);

  // Someone who has already settled their face shape shouldn't be asked for it
  // every week. If this fails, the form asks as usual.
  const hair = await loadHair();
  const knownShapes = hair.error ? [] : hair.faceShapeIds;

  return (
    <div className="app-shell">
      <ReadingForm
        sessionId={sessionId}
        vocab={vocab}
        knownShapes={knownShapes}
        alreadyRead={existing.length > 0}
        currentModelVersion={READING_MODEL_VERSION}
      />
      <TabBar />
    </div>
  );
}
