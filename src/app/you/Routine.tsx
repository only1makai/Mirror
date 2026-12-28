"use client";

import { useId, useState } from "react";
import {
  routineFor,
  type Product,
  type RoutineArea,
  type RoutineItem,
  type RoutineStep,
  type TypeOption,
} from "@/lib/routine";
import type { UpcomingEvent } from "@/lib/goal-load";
import AddProduct from "./AddProduct";

export default function Routine({
  area,
  types,
  savedType,
  isSensitive,
  steps,
  products,
  active,
  event,
  today,
}: {
  area: RoutineArea;
  types: TypeOption[];
  savedType: string | null;
  isSensitive: boolean;
  steps: RoutineStep[];
  products: Product[];
  active: RoutineItem[];
  event: UpcomingEvent | null;
  today: string;
}) {
  const id = useId();
  // Choosing another type here only changes what is shown. The reading form
  // stays the one place a type is saved.
  const [type, setType] = useState(savedType ?? "");
  const [adding, setAdding] = useState<string | null>(null);

  const saved = types.find((t) => t.id === savedType);
  const routine = type ? routineFor(steps, area, type, isSensitive) : null;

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

      {routine?.products.map((s) => {
        const product = products.find((p) => p.category === s.product_category);
        const inUse = active.some(
          (i) => i.product?.category === s.product_category,
        );
        return (
          <div key={s.id} className="routine-step">
            <div className="routine-head">
              <h3>
                {s.title}
                {s.is_optional && <span className="muted"> · optional</span>}
              </h3>
              {inUse ? (
                <span className="muted">In use</span>
              ) : (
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
              )}
            </div>
            <p>{s.body}</p>
            {product && (
              <p className="muted">For example: {product.examples}.</p>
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
                    name: product?.name ?? s.title,
                    category: s.product_category,
                    schedule: s.schedule,
                  }}
                  onDone={() => setAdding(null)}
                />
              </div>
            )}
          </div>
        );
      })}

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
