"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDay, formatShortDay } from "@/lib/day";
import {
  judgeOn,
  tooEarlyUntil,
  type Product,
  type RoutineItem,
} from "@/lib/routine";
import { VERDICT_SAID, canJudge, isReady } from "@/lib/working";
import { SCHEDULE_LABEL, type StackItem } from "@/lib/types";
import type { UpcomingEvent } from "@/lib/goal-load";
import AddProduct, { KindOptions } from "./AddProduct";
import { endStackItem, setStackItemKind } from "./actions";

export type ListedItem = StackItem & RoutineItem;

export default function StackManager({
  active,
  ended,
  products,
  event,
  today,
}: {
  active: ListedItem[];
  ended: ListedItem[];
  products: Product[];
  event: UpcomingEvent | null;
  today: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    setErr(null);
    try {
      const res = await action();
      if (res.ok) router.refresh();
      else setErr(res.error ?? "Failed");
    } catch {
      setErr("No connection. Nothing was changed.");
    }
    setBusy(false);
  }

  return (
    <>
      <h2>What you use</h2>
      {err && (
        <div className="banner danger" role="alert">
          {err}
        </div>
      )}

      {active.length === 0 ? (
        <p className="muted">
          Nothing yet. What you add here is what you tick off on Today.
        </p>
      ) : (
        <div className="card">
          {active.map((s) => (
            <div key={s.id} className="list-item">
              <div>
                <div style={{ fontWeight: 600 }}>{s.product_name}</div>
                <div className="muted">
                  {[
                    s.product?.name !== s.product_name &&
                      (s.product?.name ?? s.category),
                    s.schedule && SCHEDULE_LABEL[s.schedule],
                    s.started_at && `since ${s.started_roughly ? "about " : ""}${formatShortDay(s.started_at)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                <JudgeDate item={s} today={today} />
                {canJudge(s) && isReady(s, today) && (
                  <Link
                    href={`/compare/working/${s.id}`}
                    className="inline-link"
                  >
                    {s.verdict
                      ? `You said ${VERDICT_SAID[s.verdict]}`
                      : "Is it working?"}
                  </Link>
                )}
                {!s.product && (
                  <select
                    className="select"
                    style={{ marginTop: 8 }}
                    aria-label={`What is ${s.product_name}?`}
                    value=""
                    disabled={busy}
                    onChange={(e) => {
                      const kind = e.target.value;
                      if (kind) run(() => setStackItemKind(s.id, kind));
                    }}
                  >
                    <KindOptions products={products} />
                  </select>
                )}
              </div>
              <button
                className="linkbtn"
                aria-label={`End ${s.product_name}`}
                onClick={() => run(() => endStackItem(s.id))}
                disabled={busy}
              >
                End
              </button>
            </div>
          ))}
        </div>
      )}

      {adding ? (
        <div className="card">
          <AddProduct
            active={active}
            products={products}
            event={event}
            today={today}
            onDone={() => setAdding(false)}
          />
        </div>
      ) : (
        <button
          className="btn secondary"
          style={{ marginBottom: 14 }}
          onClick={() => setAdding(true)}
        >
          Add something else
        </button>
      )}

      {ended.length > 0 && (
        <>
          <h2>Ended</h2>
          <div className="card">
            {ended.map((s) => (
              <div key={s.id} className="list-item">
                <div>
                  <div style={{ fontWeight: 600 }}>{s.product_name}</div>
                  <div className="muted">ended {s.ended_at}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

// Says when, what to look for, and whose number the date is. Never says
// whether the product worked: that is the user's call.
function JudgeDate({ item, today }: { item: ListedItem; today: string }) {
  const { product } = item;
  const day = judgeOn(item);
  if (product && !product.is_habit && product.is_prescription) {
    return <div className="muted">Keep to the schedule your doctor gave you.</div>;
  }
  if (!day || product?.is_habit) {
    return <div className="muted">A quick fix, so there’s nothing to judge.</div>;
  }
  const early = tooEarlyUntil(item, today);
  return (
    <div className="muted">
      {early
        ? `Too early to tell until ${formatDay(early)}.`
        : `You can judge it now, since ${formatShortDay(day)}.`}
      {product
        ? ` What to look for: ${product.judge_by} The date comes from ${product.judge_basis}.`
        : " That’s the longest wait, because Mirror doesn’t know what it is. Pick a kind for a closer date."}
    </div>
  );
}
