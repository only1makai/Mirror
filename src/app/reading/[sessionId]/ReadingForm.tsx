"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  DIMORPHISM_CLASSIFICATIONS,
  DIMORPHISM_LABEL,
  JAW_ANGLES,
  type DimorphismClassification,
  type ReadingSuggestion,
  type RefOption,
  type SuggestResponse,
  type Vocabularies,
} from "@/lib/types";
import { useRef } from "react";
import FieldLabel from "@/components/FieldLabel";
import { HAIR_INFO, THICKNESS_OPTIONS } from "@/app/you/hair/options";
import type { Thickness } from "@/lib/hair/pick";
import { clearDraft, keepDraft, loadDraft } from "@/lib/reading-draft";
import { saveReading } from "./actions";

// Lives only in this form. It is an answer, not a shape, so it never joins the
// reference list the vision model picks from; it is saved as a null shape.
const NOT_SURE = "not_sure";

type ShapeChoice = { primary: string; secondary: string };

function labelOf(options: RefOption[], id: string): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

function summarize(parts: (string | false | undefined)[], empty = "Not set") {
  const filled = parts.filter(Boolean).join(", ");
  return filled === "" ? empty : filled[0].toUpperCase() + filled.slice(1);
}

function Fold({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <details className="card fold">
      <summary>
        <span>
          {title}
          <span className="muted">{summary}</span>
        </span>
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

// Four questions up front, only one of them required. Everything else is
// still here and still saved, folded away so that finishing a capture does not
// feel like filling in a questionnaire.
//
// Every field below is an ordinary editable control with a value already in
// it. There is deliberately no confidence badge, no "AI suggested" chrome and
// no accept/reject affordance: the photos pre-fill the form, the user edits
// what they disagree with, and pressing Save is the only thing that records
// anything. Face shape tested unreliable from photographs on this project, so
// treating the model's answer as a starting value rather than an answer is
// the whole design, not a hedge.
export default function ReadingForm({
  sessionId,
  vocab,
  knownShapes,
  alreadyRead,
  currentModelVersion,
}: {
  sessionId: string;
  vocab: Vocabularies;
  // The shape the user already has, main one first. Empty if there is none.
  knownShapes: string[];
  alreadyRead: boolean;
  currentModelVersion: string;
}) {
  const router = useRouter();

  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(true);
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  const [suggestedShape, setSuggestedShape] = useState<ShapeChoice | null>(null);

  const [primary, setPrimary] = useState(knownShapes[0] ?? "");
  const [secondary, setSecondary] = useState(knownShapes[1] ?? "");
  const notSure = primary === NOT_SURE;
  const [foreheadMm, setForeheadMm] = useState("");
  const [cheekboneMm, setCheekboneMm] = useState("");
  const [jawMm, setJawMm] = useState("");
  const [lengthMm, setLengthMm] = useState("");
  const [jawAngle, setJawAngle] = useState("");
  const [ratio, setRatio] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [shapeFlag, setShapeFlag] = useState("");

  const [skinType, setSkinType] = useState("");
  const [sensitive, setSensitive] = useState(false);
  const [skinFlag, setSkinFlag] = useState("");

  const [hairType, setHairType] = useState("");
  const [thickness, setThickness] = useState<Thickness | "">("");
  const [hairFlag, setHairFlag] = useState("");

  const [summary, setSummary] = useState("");
  const [traits, setTraits] = useState<
    Record<string, DimorphismClassification | "">
  >({});
  const [conditions, setConditions] = useState<
    Record<string, { on: boolean; notes: string }>
  >({});

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function applySuggestion(s: ReadingSuggestion) {
    // The model declining to name a shape is the same answer as the user's
    // "not sure", so the form starts there instead of demanding a guess, unless
    // the user has a shape already.
    setPrimary(s.face_shape_primary_id ?? knownShapes[0] ?? NOT_SURE);
    setSecondary(
      (s.face_shape_primary_id ? s.face_shape_secondary_id : knownShapes[1]) ??
        "",
    );
    setSuggestedShape({
      primary: s.face_shape_primary_id ?? "",
      secondary: s.face_shape_secondary_id ?? "",
    });
    const m = s.face_shape_measurements;
    setJawAngle(m.jaw_angle ?? "");
    setRatio(
      m.ratio_length_to_cheekbone != null
        ? String(m.ratio_length_to_cheekbone)
        : "",
    );
    setReasoning(m.reasoning ?? "");
    setShapeFlag(s.face_shape_quality_flag ?? "");
    setSkinType(s.skin_type_id ?? "");
    setSensitive(s.skin_is_sensitive);
    setSkinFlag(s.skin_quality_flag ?? "");
    setHairType(s.hair_type_id ?? "");
    setThickness(s.hair_thickness ?? "");
    setHairFlag(s.hair_quality_flag ?? "");
    setSummary(s.dimorphism_summary ?? "");
    setTraits(
      Object.fromEntries(
        s.dimorphism_findings.map((f) => [f.trait_id, f.classification]),
      ),
    );
    setConditions(
      Object.fromEntries(
        s.condition_findings.map((f) => [
          f.condition_id,
          { on: true, notes: f.notes ?? "" },
        ]),
      ),
    );
  }

  const runSuggestion = useCallback(async () => {
    setStatus("loading");
    setSuggestError(null);
    const failWith = (message: string) => {
      setSuggestError(message);
      setStatus("failed");
    };

    let res: Response;
    try {
      res = await fetch("/api/readings/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } catch {
      // fetch only rejects when no response arrived, so this is the one case
      // where the connection is a fair thing to blame.
      failWith(
        "Could not reach the server to read your photos. Check your connection.",
      );
      return;
    }

    // Middleware answers a signed-out request by redirecting to the login page.
    if (res.redirected && new URL(res.url).pathname === "/login") {
      failWith("You are signed out. Sign in again to read your photos.");
      return;
    }

    // The route always answers in JSON. Anything else came from the platform:
    // the function crashed or was cut off before it could explain itself.
    const body = (await res.json().catch(() => null)) as SuggestResponse | null;
    if (!body) {
      failWith(
        res.status === 504
          ? "Reading your photos took too long and the server stopped. Try again."
          : `The server failed while reading your photos (error ${res.status}). This is a problem with the app, not your connection.`,
      );
      return;
    }
    if (!body.ok) {
      setCanRetry(body.stage !== "limit");
      failWith(body.message);
      return;
    }
    keepDraft({
      sessionId,
      suggestion: body.suggestion,
      modelVersion: body.modelVersion,
    });
    applySuggestion(body.suggestion);
    setModelVersion(body.modelVersion);
    setStatus("ready");
  }, [sessionId]);

  // React runs effects twice in development, which would pay for two readings.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (alreadyRead) {
      setStatus("ready");
      return;
    }
    const draft = loadDraft(sessionId, currentModelVersion);
    if (!draft) {
      runSuggestion();
      return;
    }
    applySuggestion(draft.suggestion);
    setModelVersion(draft.modelVersion);
    setStatus("ready");
  }, [alreadyRead, currentModelVersion, runSuggestion, sessionId]);

  // 'model' only survives an untouched face shape. Any edit and this is the
  // user's classification, which is exactly what face_shape_source records.
  function faceShapeSource(): "model" | "manual" {
    if (!suggestedShape) return "manual";
    return suggestedShape.primary === primary &&
      suggestedShape.secondary === secondary
      ? "model"
      : "manual";
  }

  function numOrNull(v: string): number | null {
    if (v.trim() === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  async function submit() {
    setSaving(true);
    setSaveError(null);
    const res = await saveReading({
      sessionId,
      face_shape_not_sure: notSure,
      face_shape_primary_id: primary === "" || notSure ? null : primary,
      face_shape_secondary_id: secondary === "" || notSure ? null : secondary,
      face_shape_source: faceShapeSource(),
      face_shape_measurements: {
        forehead_width_mm: numOrNull(foreheadMm),
        cheekbone_width_mm: numOrNull(cheekboneMm),
        jaw_width_mm: numOrNull(jawMm),
        face_length_mm: numOrNull(lengthMm),
        jaw_angle: jawAngle === "" ? null : (jawAngle as "rounded" | "defined"),
        ratio_length_to_cheekbone: numOrNull(ratio),
        reasoning: reasoning.trim() === "" ? null : reasoning.trim(),
      },
      face_shape_quality_flag: shapeFlag.trim() === "" ? null : shapeFlag.trim(),
      skin_type_id: skinType === "" ? null : skinType,
      skin_is_sensitive: sensitive,
      skin_quality_flag: skinFlag.trim() === "" ? null : skinFlag.trim(),
      hair_type_id: hairType === "" ? null : hairType,
      hair_thickness: thickness === "" ? null : thickness,
      hair_quality_flag: hairFlag.trim() === "" ? null : hairFlag.trim(),
      dimorphism_summary: summary.trim() === "" ? null : summary.trim(),
      dimorphism_findings: Object.entries(traits)
        .filter(([, c]) => c !== "")
        .map(([trait_id, c]) => ({ trait_id, classification: c as string })),
      condition_findings: Object.entries(conditions)
        .filter(([, v]) => v.on)
        .map(([condition_id, v]) => ({
          condition_id,
          notes: v.notes.trim() === "" ? null : v.notes.trim(),
        })),
      model_version: modelVersion,
    }).catch(() => ({
      ok: false as const,
      message:
        "No connection, so this wasn’t saved. Your answers are still here. Try again.",
    }));
    if (res.ok) clearDraft();
    // Still busy on success: a second tap while the next page loads would save
    // the reading twice.
    if (res.ok) {
      // You holds the cards this reading feeds. Progress has nothing to compare
      // until there are two sets of photos.
      router.push("/you");
      return;
    }
    setSaving(false);
    setSaveError(res.message);
  }

  // Saving records what is inside closed sections too, so each one has to say
  // what it holds. Without these lines a suggested condition could be saved
  // without the user ever having seen it.
  const shapeSummary = summarize([
    !notSure &&
      secondary !== "" &&
      secondary !== primary &&
      `Secondary: ${labelOf(vocab.faceShapes, secondary).toLowerCase()}`,
    jawAngle !== "" && `${jawAngle} jaw`,
    ratio.trim() !== "" && `length ratio ${ratio.trim()}`,
    reasoning.trim() !== "" && "notes",
    shapeFlag.trim() !== "" && "photo quality note",
  ]);
  const skinHairSummary = summarize([
    sensitive && "Reacts easily",
    skinFlag.trim() !== "" && "skin photo note",
    hairFlag.trim() !== "" && "hair photo note",
  ]);
  const conditionSummary = summarize(
    vocab.conditions.map((c) => conditions[c.id]?.on && c.label),
    "None noted",
  );
  const traitsSet = vocab.dimorphismTraits.filter((t) => traits[t.id]).length;
  const dimorphismSummary = summarize([
    summary.trim() !== "" && "Summary",
    traitsSet > 0 && `${traitsSet} ${traitsSet === 1 ? "trait" : "traits"} set`,
  ]);
  const measurementSummary = summarize([
    foreheadMm.trim() !== "" && `Forehead ${foreheadMm.trim()} mm`,
    cheekboneMm.trim() !== "" && `cheekbones ${cheekboneMm.trim()} mm`,
    jawMm.trim() !== "" && `jaw ${jawMm.trim()} mm`,
    lengthMm.trim() !== "" && `length ${lengthMm.trim()} mm`,
  ]);

  if (alreadyRead) {
    return (
      <div className="container">
        <h1>Reading</h1>
        <div className="banner warn">
          These photos already have a reading. You can record another one with
          your next weekly photos.
        </div>
        <button className="btn" onClick={() => router.push("/compare")}>
          Back to compare
        </button>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="container">
        <h1>Reading</h1>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            <span className="spinner" /> Reading your three photos. This takes a
            few moments.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1>Reading</h1>

      {status === "failed" && (
        <div className="banner danger">
          {suggestError}
          <div className="row" style={{ marginTop: 12 }}>
            {canRetry && (
              <button className="btn secondary" onClick={runSuggestion}>
                Try again
              </button>
            )}
            <button className="btn ghost" onClick={() => setStatus("ready")}>
              Fill in manually
            </button>
          </div>
        </div>
      )}

      <p className="muted">
        {status === "ready" && modelVersion
          ? "Filled in from your photos. Change anything that looks wrong, or open a section below for more. Nothing is recorded until you save."
          : "Only face shape is needed, and “Not sure” is a fine answer. Everything else is optional."}
      </p>

      <div className="card">
        <div className="field">
          <label htmlFor="face-shape">Face shape</label>
          <select
            id="face-shape"
            className="select"
            value={primary}
            onChange={(e) => setPrimary(e.target.value)}
          >
            <option value="" disabled>
              Choose one
            </option>
            {vocab.faceShapes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
            <option value={NOT_SURE}>Not sure</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="skin-type">Skin type (optional)</label>
          <select
            id="skin-type"
            className="select"
            value={skinType}
            onChange={(e) => setSkinType(e.target.value)}
          >
            <option value="">Not set</option>
            {vocab.skinTypes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="hair-type">Hair type (optional)</label>
          <select
            id="hair-type"
            className="select"
            value={hairType}
            onChange={(e) => setHairType(e.target.value)}
          >
            <option value="">Not set</option>
            {vocab.hairTypes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <FieldLabel
            label="Hair thickness (optional)"
            htmlFor="hair-thickness"
            info={HAIR_INFO.thickness}
          />
          <select
            id="hair-thickness"
            className="select"
            value={thickness}
            onChange={(e) => setThickness(e.target.value as Thickness | "")}
          >
            <option value="">Not set</option>
            {THICKNESS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Fold title="Face shape details" summary={shapeSummary}>
        {!notSure && (
          <div className="field">
            <label htmlFor="face-shape-second">Secondary (optional)</label>
            <select
              id="face-shape-second"
              className="select"
              value={secondary}
              onChange={(e) => setSecondary(e.target.value)}
            >
              <option value="">None</option>
              {vocab.faceShapes
                .filter((o) => o.id !== primary)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="jaw-angle">Jaw angle</label>
          <select
            id="jaw-angle"
            className="select"
            value={jawAngle}
            onChange={(e) => setJawAngle(e.target.value)}
          >
            <option value="">Not set</option>
            {JAW_ANGLES.map((a) => (
              <option key={a} value={a}>
                {a === "rounded"
                  ? "Rounded, one continuous curve"
                  : "Defined, a distinct corner"}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="length-ratio">Length divided by cheekbone width</label>
          <input
            id="length-ratio"
            className="input"
            inputMode="decimal"
            value={ratio}
            onChange={(e) => setRatio(e.target.value)}
            placeholder="e.g. 1.5"
          />
        </div>
        <div className="field">
          <label htmlFor="shape-notes">Notes on the shape call</label>
          <textarea
            id="shape-notes"
            className="textarea"
            rows={3}
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="shape-photo-note">Photo quality note</label>
          <input
            id="shape-photo-note"
            className="input"
            value={shapeFlag}
            onChange={(e) => setShapeFlag(e.target.value)}
            placeholder="Anything that made this hard to judge"
          />
        </div>
      </Fold>

      <Fold title="Skin and hair details" summary={skinHairSummary}>
        <div className="field">
          <label className="toggle">
            <input
              type="checkbox"
              checked={sensitive}
              onChange={(e) => setSensitive(e.target.checked)}
            />
            Reacts easily (can apply to any type)
          </label>
        </div>
        <div className="field">
          <label htmlFor="skin-photo-note">Skin photo quality note</label>
          <input
            id="skin-photo-note"
            className="input"
            value={skinFlag}
            onChange={(e) => setSkinFlag(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="hair-photo-note">Hair photo quality note</label>
          <input
            id="hair-photo-note"
            className="input"
            value={hairFlag}
            onChange={(e) => setHairFlag(e.target.value)}
          />
        </div>
      </Fold>

      <Fold title="Conditions" summary={conditionSummary}>
        <p className="muted" style={{ marginTop: 0 }}>
          Only what is actually visible. Nothing selected is the normal result.
        </p>
        {vocab.conditions.map((c) => {
          const state = conditions[c.id] ?? { on: false, notes: "" };
          return (
            <div className="field" key={c.id}>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={state.on}
                  onChange={(e) =>
                    setConditions((cur) => ({
                      ...cur,
                      [c.id]: { ...state, on: e.target.checked },
                    }))
                  }
                />
                {c.label}
              </label>
              {state.on && (
                <input
                  className="input"
                  style={{ marginTop: 8 }}
                  value={state.notes}
                  placeholder="What you can see"
                  onChange={(e) =>
                    setConditions((cur) => ({
                      ...cur,
                      [c.id]: { ...state, notes: e.target.value },
                    }))
                  }
                />
              )}
            </div>
          );
        })}
      </Fold>

      <Fold title="Dimorphism" summary={dimorphismSummary}>
        <p className="muted" style={{ marginTop: 0 }}>
          Population tendencies in three fixed categories. Not a scale, and
          nothing here ranks anything. Leave a trait unset if the photos do not
          show it clearly.
        </p>
        <div className="field">
          <label htmlFor="traits-summary">Summary</label>
          <textarea
            id="traits-summary"
            className="textarea"
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>
        {vocab.dimorphismTraits.map((t) => (
          <div className="field" key={t.id}>
            <label id={`trait-${t.id}`}>{t.label}</label>
            <div
              className="scale"
              role="group"
              aria-labelledby={`trait-${t.id}`}
            >
              <button
                type="button"
                className={!traits[t.id] ? "on" : ""}
                onClick={() => setTraits((cur) => ({ ...cur, [t.id]: "" }))}
              >
                Unset
              </button>
              {DIMORPHISM_CLASSIFICATIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={traits[t.id] === c ? "on" : ""}
                  onClick={() => setTraits((cur) => ({ ...cur, [t.id]: c }))}
                >
                  {DIMORPHISM_LABEL[c].replace("-typical", "")}
                </button>
              ))}
            </div>
          </div>
        ))}
      </Fold>

      <Fold title="Tape measurements" summary={measurementSummary}>
        <p className="muted" style={{ marginTop: 0 }}>
          Tape measure, in millimetres. A photo carries no scale reference, so
          these are never filled in for you, and they are the measurement this
          project actually trusts.
        </p>
        <div className="row">
          <div className="field">
            <label htmlFor="forehead-mm">Forehead width</label>
            <input
              id="forehead-mm"
              className="input"
              inputMode="numeric"
              value={foreheadMm}
              onChange={(e) => setForeheadMm(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="cheekbone-mm">Cheekbone width</label>
            <input
              id="cheekbone-mm"
              className="input"
              inputMode="numeric"
              value={cheekboneMm}
              onChange={(e) => setCheekboneMm(e.target.value)}
            />
          </div>
        </div>
        <div className="row">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="jaw-mm">Jaw width</label>
            <input
              id="jaw-mm"
              className="input"
              inputMode="numeric"
              value={jawMm}
              onChange={(e) => setJawMm(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="length-mm">Face length</label>
            <input
              id="length-mm"
              className="input"
              inputMode="numeric"
              value={lengthMm}
              onChange={(e) => setLengthMm(e.target.value)}
            />
          </div>
        </div>
      </Fold>

      {saveError && <div className="banner danger">{saveError}</div>}

      <button
        className="btn"
        style={{ marginTop: 12 }}
        onClick={submit}
        disabled={saving}
      >
        {saving ? (
          <>
            <span className="spinner" /> Saving
          </>
        ) : (
          "Save reading"
        )}
      </button>

      <p className="muted" style={{ marginTop: 14 }}>
        Teeth shade is not part of this reading. It needs a fourth photo the
        capture flow does not take yet.
      </p>
    </div>
  );
}
