"use client";

import { useState } from "react";
import type { BeardNever, Coverage } from "@/lib/look/beard";
import Choices from "../hair/Choices";
import { useSave } from "../hair/useSave";
import { saveBeardAnswers } from "../look-actions";
import { COVERAGE_OPTIONS, NEVER_OPTIONS, TRIM_OPTIONS } from "./options";

export default function BeardQuestions({
  coverage: savedCoverage,
  weeklyTrims,
  nevers: savedNevers,
}: {
  coverage: Coverage | null;
  weeklyTrims: number | null;
  nevers: BeardNever[];
}) {
  const [coverage, setCoverage] = useState(savedCoverage);
  const [trims, setTrims] = useState(weeklyTrims);
  const [nevers, setNevers] = useState(savedNevers);
  const { busy, error, save } = useSave();

  async function submit() {
    if (!coverage || !trims) return;
    const ok = await save(() =>
      saveBeardAnswers({ coverage, weeklyTrims: trims, nevers }),
    );
    // The picks these answers change are at the top of the page.
    if (ok) window.scrollTo({ top: 0 });
  }

  return (
    <div>
      <Choices
        label="After a week or two without shaving, how does it grow in?"
        options={COVERAGE_OPTIONS}
        on={coverage ? [coverage] : []}
        onTap={setCoverage}
      />
      <Choices
        label="How often will you trim or shave?"
        options={TRIM_OPTIONS}
        on={trims ? [trims] : []}
        onTap={setTrims}
      />
      <Choices
        label="Anything you never want? Skip this if not."
        options={NEVER_OPTIONS}
        on={nevers}
        onTap={(v) =>
          setNevers(
            nevers.includes(v) ? nevers.filter((n) => n !== v) : [...nevers, v],
          )
        }
      />
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
      <button
        type="button"
        className="btn"
        onClick={submit}
        disabled={busy || !coverage || !trims}
      >
        {busy ? "Saving…" : "Show what works"}
      </button>
    </div>
  );
}
