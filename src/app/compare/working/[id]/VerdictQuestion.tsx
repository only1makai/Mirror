"use client";

import { useRouter } from "next/navigation";
import Choices from "@/app/you/hair/Choices";
import { useSave } from "@/app/you/hair/useSave";
import { endStackItem } from "@/app/you/actions";
import { VERDICTS, type ProductVerdict } from "@/lib/working";
import { setProductVerdict } from "../actions";

const NEXT: Record<ProductVerdict, string> = {
  working: "Good. Keep it as it is.",
  not_sure: "That’s fine. Keep using it, and Mirror will ask again in four weeks.",
  not_working:
    "You can stop using it. If a doctor prescribed it, ask them first.",
};

export default function VerdictQuestion({
  id,
  verdict,
  canEnd,
}: {
  id: string;
  verdict: ProductVerdict | null;
  canEnd: boolean;
}) {
  const router = useRouter();
  const { busy, error, save } = useSave();

  return (
    <>
      <h2 className="card-title">Is it working for you?</h2>
      <Choices
        label="Go by the photos and how it feels."
        options={[...VERDICTS]}
        on={verdict ? [verdict] : []}
        disabled={busy}
        onTap={(v) => save(() => setProductVerdict(id, v))}
      />
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
      {verdict && canEnd && (
        <p className="muted" style={{ margin: 0 }} role="status">
          {NEXT[verdict]}
        </p>
      )}
      {verdict === "not_working" && canEnd && (
        <button
          type="button"
          className="btn secondary"
          style={{ marginTop: 12 }}
          disabled={busy}
          onClick={() =>
            save(async () => {
              const res = await endStackItem(id);
              if (!res.ok) return { ok: false, error: res.error ?? "Failed" };
              router.refresh();
              return { ok: true };
            })
          }
        >
          Take it out of my routine
        </button>
      )}
    </>
  );
}
