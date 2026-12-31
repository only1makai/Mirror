"use client";

import { useRouter } from "next/navigation";
import type { Fix } from "@/lib/owned";
import { endStackItem, putAway, setSchedule, startOwned } from "../actions";
import { useSave } from "../hair/useSave";

type Change = Fix | "start" | "remove";

async function run(id: string, change: Change) {
  switch (change) {
    case "to_night":
      return setSchedule(id, "pm");
    case "to_morning":
      return setSchedule(id, "am");
    case "put_away":
      return putAway(id);
    case "start":
      return startOwned(id);
    case "remove": {
      const res = await endStackItem(id);
      return res.ok
        ? { ok: true as const }
        : { ok: false as const, error: res.error ?? "Save failed" };
    }
  }
}

// One tap for each thing the page suggests, so advice never means going off to
// find another screen.
export default function ChangeButton({
  id,
  change,
  label,
  name,
  main = false,
}: {
  id: string;
  change: Change;
  label: string;
  // The product, for screen readers: the same label repeats down the page.
  name: string;
  main?: boolean;
}) {
  const router = useRouter();
  const { busy, error, save } = useSave();
  return (
    <span>
      <button
        type="button"
        className={
          change === "remove" ? "linkbtn" : `btn compact${main ? "" : " secondary"}`
        }
        aria-label={`${label}: ${name}`}
        disabled={busy}
        onClick={async () => {
          if (await save(() => run(id, change))) router.refresh();
        }}
      >
        {label}
      </button>
      {error && (
        <span className="muted" role="alert">
          {" "}
          That didn’t save.
        </span>
      )}
    </span>
  );
}
