"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { tooCloseToStart } from "@/lib/goal";
import {
  HELP_LABEL,
  covering,
  helpFor,
  isStyling,
  routineFor,
  treatmentInUse,
  type Habit,
  type HelpsWith,
  type Product,
  type RoutineArea,
  type RoutineItem,
  type RoutineSettings,
  type RoutineStep,
  type TypeOption,
} from "@/lib/routine";
import type { UpcomingEvent } from "@/lib/goal-load";
import AddProduct from "./AddProduct";
import AddHabit from "./AddHabit";
import FoldRow from "./FoldRow";

export default function Routine({
  area,
  types,
  savedType,
  isSensitive,
  steps,
  kinds,
  active,
  shelf,
  cutToStyle,
  event,
  today,
  settings,
  onHelp,
  onExtra,
}: {
  area: RoutineArea;
  types: TypeOption[];
  savedType: string | null;
  isSensitive: boolean;
  steps: RoutineStep[];
  kinds: (Product | Habit)[];
  active: RoutineItem[];
  // Owned but not started.
  shelf: RoutineItem[];
  cutToStyle: string | null;
  event: UpcomingEvent | null;
  today: string;
  settings: RoutineSettings;
  onHelp: (next: HelpsWith | null) => void;
  onExtra: () => void;
}) {
  const id = useId();
  // Choosing another type here only changes what is shown. The reading form
  // stays the one place a type is saved.
  const [type, setType] = useState(savedType ?? "");
  const [adding, setAdding] = useState<string | null>(null);

  const saved = types.find((t) => t.id === savedType);
  const inUseKinds = new Set(
    active.flatMap((i) => (i.product ? [i.product.category] : [])),
  );
  const routine = type
    ? routineFor(
        steps,
        area,
        type,
        isSensitive,
        settings,
        inUseKinds,
        !!cutToStyle,
      )
    : null;
  // Styling only shows on Extra, so on a lower setting the card says where it is.
  const styling =
    area === "hair" && type
      ? routineFor(
          steps,
          area,
          type,
          isSensitive,
          { ...settings, effort: "extra" },
          inUseKinds,
        ).shown.filter((s) => !routine?.shown.includes(s))
      : [];
  const products = kinds.filter((k): k is Product => !k.is_habit);
  const help =
    area === "skin" && type && settings.effort !== "simple"
      ? helpFor(steps, type, isSensitive)
      : null;

  return (
    <div className="card">
      <label htmlFor={id} className="card-title routine-label">
        {area === "skin" ? "Skin type" : "Hair type"}
      </label>
      <select
        id={id}
        className="select"
        value={type}
        onChange={(e) => {
          setType(e.target.value);
          setAdding(null);
        }}
      >
        {!saved && <option value="">Pick one to see its routine</option>}
        {types.map((t) => (
          <option key={t.id} value={t.id}>
            {t.display_name}
          </option>
        ))}
      </select>
      {type && type !== savedType && (
        <p className="muted" style={{ margin: "8px 0 0" }}>
          {saved
            ? `Just looking. Your saved type is still ${saved.display_name.toLowerCase()}.`
            : "Just looking. Your type is saved when you finish a scan."}
        </p>
      )}

      {help && help.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3 id={`${id}-help`} className="routine-ask">
            What would you like help with?
          </h3>
          <div
            className="scale wrap"
            role="group"
            aria-labelledby={`${id}-help`}
          >
            {help.map((h) => {
              const on = settings.helps_with === h;
              return (
                <button
                  key={h}
                  type="button"
                  className={on ? "on" : ""}
                  aria-pressed={on}
                  // A second tap on the same answer takes it back.
                  onClick={() => onHelp(on ? null : h)}
                >
                  {HELP_LABEL[h]}
                </button>
              );
            })}
          </div>
          <p className="muted" style={{ margin: "8px 0 0" }}>
            Pick one, or none. One treatment at a time is plenty.
          </p>
        </div>
      )}
      {help && help.length === 0 && (
        <p className="muted" style={{ margin: "12px 0 0" }}>
          You marked your skin as sensitive, so Mirror doesn’t suggest a
          treatment. A dermatologist can.
        </p>
      )}

      {routine?.shown.map((s) => {
        const kind = kinds.find((k) => k.category === s.product_category);
        // Any cleanser covers the cleanser step, not just the kind named here.
        const covered = covering(active, kind);
        const inUse =
          !!covered ||
          (!!s.product_category && inUseKinds.has(s.product_category));
        const owned = inUse
          ? null
          : (shelf.find((i) => i.product?.category === kind?.category) ??
            covering(shelf, kind));
        const later =
          !!kind && !!event && tooCloseToStart(kind, today, event.on);
        const other = treatmentInUse(steps, kind ?? null, active);
        return (
          <FoldRow
            key={s.id}
            title={
              <>
                {s.title}
                {s.is_optional && <span className="muted"> · optional</span>}
              </>
            }
            opened={adding === s.id}
            action={
              inUse ? (
                <span className="muted">In use</span>
              ) : kind?.is_habit && s.schedule ? (
                <AddHabit habit={kind} schedule={s.schedule} />
              ) : (
                kind &&
                !owned &&
                adding !== s.id && (
                  <button
                    type="button"
                    className="btn secondary compact"
                    aria-label={`Add ${s.title}`}
                    onClick={() => setAdding(s.id)}
                  >
                    Add
                  </button>
                )
              )
            }
            note={
              <>
                {cutToStyle && isStyling(s) && (
                  <p className="muted">For your haircut: {cutToStyle}.</p>
                )}
                {covered && (
                  <p className="muted">You use {covered.product_name}.</p>
                )}
                {owned && (
                  <p className="muted">
                    You already have {owned.product_name}.{" "}
                    <Link href="/you/shelf">Start it from what you own</Link>
                  </p>
                )}
                {!inUse && adding !== s.id && (later || other) && (
                  <p className="hold-note">
                    {later
                      ? `Save it for after ${event!.name}.${kind?.is_habit ? "" : " Already using it? Add it with the day you started."}`
                      : `You already use ${other!.product_name}. Use one treatment at a time.`}
                  </p>
                )}
              </>
            }
          >
            <p>{s.body}</p>
            {kind && !kind.is_habit && !covered && !owned && (
              <p className="muted">For example: {kind.examples}.</p>
            )}
            <Source step={s} />
            {adding === s.id && !inUse && s.product_category && s.schedule && (
              <div style={{ marginTop: 14 }}>
                <AddProduct
                  active={active}
                  products={products}
                  event={event}
                  today={today}
                  preset={{
                    name: kind?.name ?? s.title,
                    category: s.product_category,
                    schedule: s.schedule,
                  }}
                  onDone={() => setAdding(null)}
                />
              </div>
            )}
          </FoldRow>
        );
      })}

      {styling.length > 0 && (
        <div className="routine-step">
          <p>
            Styling steps for your hair:{" "}
            {styling.map((s) => s.title.toLowerCase()).join(", ")}.
          </p>
          <button
            type="button"
            className="btn secondary compact"
            onClick={onExtra}
          >
            Show styling steps
          </button>
          <p className="muted">This switches you to Extra.</p>
        </div>
      )}

      {routine && routine.advice.length > 0 && (
        <details className="routine-more">
          <summary>
            {area === "skin"
              ? "Breakouts, sensitive skin, shaving and when to see a doctor"
              : "Washing, drying and when to see a doctor"}
          </summary>
          {routine.advice.map((s) => (
            <div key={s.id} className="routine-step">
              <h3>{s.title}</h3>
              <p>{s.body}</p>
              <Source step={s} />
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

function Source({ step }: { step: RoutineStep }) {
  return (
    <a
      className="muted"
      href={step.source_url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {step.basis}
    </a>
  );
}
