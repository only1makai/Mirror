"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDay } from "@/lib/day";
import {
  judgeOn,
  stillJudging,
  type Product,
  type RoutineItem,
} from "@/lib/routine";
import { SCHEDULE_LABEL, type Schedule } from "@/lib/types";
import { addStackItem } from "./actions";

export default function AddProduct({
  active,
  products,
  today,
  preset,
  onDone,
}: {
  active: RoutineItem[];
  products: Product[];
  today: string;
  // Set when adding from a routine step, which already knows the kind.
  preset?: { name: string; category: string; schedule: Schedule };
  onDone: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState(preset?.name ?? "");
  const [category, setCategory] = useState(preset?.category ?? "");
  const [schedule, setSchedule] = useState<Schedule>(preset?.schedule ?? "am");
  const [started, setStarted] = useState(today);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const product = products.find((p) => p.category === category) ?? null;
  // Something in use since before the other product started can't be mixed up
  // with it, so an earlier start date clears the warning.
  const clash = stillJudging(active, product, today);
  const warn = clash && started >= clash.counted_from ? clash : null;

  async function add() {
    setBusy(true);
    setErr(null);
    try {
      const res = await addStackItem({
        product_name: name.trim(),
        product_category: category || null,
        schedule,
        started_at: started || null,
      });
      if (res.ok) {
        router.refresh();
        onDone();
        return;
      }
      setErr(res.error ?? "Failed");
    } catch {
      setErr("No connection. Nothing was added.");
    }
    setBusy(false);
  }

  return (
    <div>
      {err && (
        <div className="banner danger" role="alert">
          {err}
        </div>
      )}
      <div className="field">
        <label htmlFor={`${id}-name`}>Product name</label>
        <input
          id={`${id}-name`}
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="The one you’re using"
        />
      </div>
      {!preset && (
        <div className="field">
          <label htmlFor={`${id}-kind`}>What is it?</label>
          <select
            id={`${id}-kind`}
            className="select"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              const next = products.find((p) => p.category === e.target.value);
              // Shampoo isn't a daily tick, and face products have no wash day.
              if (next?.area === "hair") setSchedule("wash");
              else if (schedule === "wash") setSchedule("am");
            }}
          >
            <KindOptions products={products} />
          </select>
        </div>
      )}
      <div className="row">
        <div className="field">
          <label htmlFor={`${id}-schedule`}>When</label>
          <select
            id={`${id}-schedule`}
            className="select"
            value={schedule}
            onChange={(e) => setSchedule(e.target.value as Schedule)}
          >
            {Object.entries(SCHEDULE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-started`}>Started</label>
          <input
            id={`${id}-started`}
            className="input"
            type="date"
            max={today}
            value={started}
            onChange={(e) => setStarted(e.target.value)}
          />
        </div>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>
        Already using it? Put roughly when you started.
      </p>

      {product?.safety_warning && (
        <div className="banner warn">{product.safety_warning}</div>
      )}
      {warn && (
        <div className="banner warn" role="status">
          You’re still finding out what {warn.product_name} does. Wait until{" "}
          {formatDay(judgeOn(warn))}, or you won’t know which one made the
          difference.
        </div>
      )}

      <div className="row">
        <button
          type="button"
          className={warn ? "btn" : "btn secondary"}
          onClick={onDone}
        >
          {warn ? "Wait" : "Cancel"}
        </button>
        <button
          type="button"
          className={warn ? "btn secondary" : "btn"}
          onClick={add}
          disabled={busy || !name.trim()}
        >
          {warn ? "Add anyway" : "Add"}
        </button>
      </div>
    </div>
  );
}

export function KindOptions({ products }: { products: Product[] }) {
  return (
    <>
      <option value="">Something else</option>
      {(["skin", "hair"] as const).map((area) => (
        <optgroup key={area} label={area === "skin" ? "Skin" : "Hair"}>
          {products
            .filter((p) => p.area === area)
            .map((p) => (
              <option key={p.category} value={p.category}>
                {p.name}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}
