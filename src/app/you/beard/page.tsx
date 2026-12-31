import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import LookTips from "@/components/LookTips";
import { createClient } from "@/lib/supabase/server";
import { asksOn } from "@/lib/hair/ask";
import { loadHair, nameOf } from "@/lib/hair/load";
import { latestVerdicts } from "@/lib/hair/pick";
import { isTrialDue } from "@/lib/look/ask";
import {
  BEARD_PICK_COUNT,
  pickBeards,
  type BeardAdvice,
  type BeardStyle,
} from "@/lib/look/beard";
import { loadLookProfile, loadTips, type BeardTrial } from "@/lib/look/load";
import { dayIn, formatDay } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import FaceShapeAnswer from "../hair/FaceShapeAnswer";
import BeardPickCard from "./BeardPickCard";
import BeardQuestions from "./BeardQuestions";
import { COVERAGE_OPTIONS, TRIM_OPTIONS } from "./options";
import { TrialQuestion, TrialRow } from "./Trials";

export const dynamic = "force-dynamic";

async function BeardContent() {
  const supabase = await createClient();
  const [look, hair, styleRows, adviceRows, trialRows, { tips, error }] =
    await Promise.all([
      loadLookProfile(),
      loadHair(),
      supabase.from("reference_beard_styles").select("*").order("id"),
      supabase.from("reference_beard_advice").select("*").order("id"),
      supabase
        .from("beard_trials")
        .select("id, style_id, started_on, created_at, verdict, note")
        .order("started_on", { ascending: false })
        .order("created_at", { ascending: false }),
      loadTips(["facial_hair"]),
    ]);
  const failed =
    look.error ??
    hair.error ??
    styleRows.error ??
    adviceRows.error ??
    trialRows.error ??
    error;
  if (failed) return <LoadError error={failed} />;

  const coverage = look.profile?.beard_coverage ?? null;
  const weeklyTrims = look.profile?.weekly_trims ?? null;
  const nevers = look.profile?.beard_nevers ?? [];
  const questions = (
    <BeardQuestions
      coverage={coverage}
      weeklyTrims={weeklyTrims}
      nevers={nevers}
    />
  );

  if (!coverage || !weeklyTrims) {
    return (
      <>
        <p className="muted" style={{ marginTop: 0 }}>
          How your beard grows decides what it can do, so that goes first.
        </p>
        <div className="card">{questions}</div>
        <h2>Good to know</h2>
        <LookTips tips={tips} />
      </>
    );
  }

  const styles = (styleRows.data ?? []) as BeardStyle[];
  const trials = (trialRows.data ?? []) as BeardTrial[];
  const today = dayIn(await userTimeZone());
  // The hair card's "latest word on each cut" rule, for styles instead.
  const verdicts = latestVerdicts(
    trials.map((t) => ({
      haircut_id: t.style_id,
      cut_on: t.started_on,
      created_at: t.created_at,
      verdict: t.verdict,
    })),
  );
  const picks = pickBeards(
    styles,
    (adviceRows.data ?? []) as BeardAdvice[],
    { coverage, weeklyTrims, nevers, faceShapes: hair.faceShapeIds },
    verdicts,
  );
  const styleName = (id: string) => nameOf(styles, id) ?? id;
  const newest = trials[0];
  const shapes = hair.faceShapeIds
    .map((id) => nameOf(hair.faceShapes, id))
    .join(", some ");

  return (
    <>
      {isTrialDue(newest, today) ? (
        <div className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">
            How is it working out? {styleName(newest.style_id)}
          </h2>
          <TrialQuestion key={newest.id} trial={newest} />
        </div>
      ) : (
        newest &&
        !newest.verdict && (
          <p className="muted">
            Trying: {styleName(newest.style_id)}. Mirror asks how it went on{" "}
            {formatDay(asksOn(newest.started_on))}.
          </p>
        )
      )}

      <h2>What works with your beard</h2>
      {picks.length < BEARD_PICK_COUNT && (
        <p className="muted">
          {picks.length === 0
            ? "No style on the list fits all your answers."
            : `Only ${picks.length} on the list ${picks.length === 1 ? "fits" : "fit"} all your answers.`}{" "}
          Trimming more often or fewer “never” choices opens it up.
        </p>
      )}
      {picks.map((p) => (
        <BeardPickCard
          key={p.style.id}
          pick={p}
          trying={newest?.style_id === p.style.id && !newest.verdict}
          lastNote={
            verdicts.get(p.style.id) === "change"
              ? (trials.find((t) => t.style_id === p.style.id && t.verdict)
                  ?.note ?? null)
              : null
          }
        />
      ))}
      <p className="muted">
        Millimeters are starting points. If in doubt, start longer.
      </p>

      <details className="card fold">
        <summary>
          <span>
            Your answers
            <span className="muted">
              {COVERAGE_OPTIONS.find((c) => c.value === coverage)?.label} ·{" "}
              {TRIM_OPTIONS.find((t) => t.value === weeklyTrims)?.label} · Face
              shape: {shapes || "not sure"}
            </span>
          </span>
        </summary>
        <div className="fold-body">
          {/* The corrected face shape is stored with the hair answers, so
              there is one copy of it. Without those there's nowhere to save. */}
          {hair.profile ? (
            <FaceShapeAnswer
              faceShapes={hair.faceShapes}
              current={hair.faceShapeIds}
            />
          ) : (
            <p className="muted">
              To change your face shape, first{" "}
              <Link href="/you/hair">answer the hair questions</Link>.
            </p>
          )}
          {questions}
        </div>
      </details>

      {trials.length > 0 && (
        <>
          <h2>What you’ve tried</h2>
          <div className="card">
            {trials.map((t) => (
              <TrialRow key={t.id} trial={t} name={styleName(t.style_id)} />
            ))}
          </div>
        </>
      )}

      <h2>Good to know</h2>
      <LookTips tips={tips} />
    </>
  );
}

export default function BeardPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/look" className="muted">
          ‹ Your look
        </Link>
        <h1>Facial hair</h1>
        <BeardContent />
      </div>
      <TabBar />
    </div>
  );
}
