"use client";

import { useState } from "react";
import Link from "next/link";
import type { Pick, Thickness } from "@/lib/hair/pick";
import type { Option } from "@/lib/hair/load";
import CutDrawing from "@/components/CutDrawing";
import Choices from "./Choices";
import { HAIR_INFO, THICKNESS_OPTIONS } from "./options";
import {
  addHaircut,
  setFaceShape,
  setHairType,
  setThickness,
  setVerdict,
} from "./actions";
import { useSave } from "./useSave";

const NOT_SURE = "not_sure";

export default function PickCard({
  pick,
  hairType,
  thickness,
  hairTypes,
  faceShapes,
  keptId,
}: {
  pick: Pick;
  hairType: string;
  thickness: Thickness;
  hairTypes: Option[];
  faceShapes: Option[];
  // The past haircut behind a "you kept it" reason.
  keptId: string | null;
}) {
  const [fixing, setFixing] = useState(false);
  const { busy, error, save } = useSave();
  const { cut, about } = pick;
  const name = (options: Option[], id: string) =>
    (options.find((o) => o.id === id)?.display_name ?? id).toLowerCase();

  const wrong =
    about === "history"
      ? "I’ve gone off it"
      : about === "thickness"
        ? `My hair isn’t ${thickness}`
        : about === "hair_type"
          ? `My hair isn’t ${name(hairTypes, hairType)}`
          : `I’m not ${name(faceShapes, about.faceShape)}`;

  const toChoices = (options: Option[]) =>
    options.map((o) => ({ value: o.id, label: o.display_name }));

  return (
    <div className="card">
      <h3 className="card-title">{cut.display_name}</h3>
      <CutDrawing id={cut.id} name={cut.display_name} />
      <p style={{ margin: "0 0 8px", fontSize: 15, lineHeight: 1.5 }}>
        {pick.reason}
      </p>
      <p className="muted" style={{ margin: "0 0 4px" }}>
        {pick.basis} · {cut.styling_minutes} minutes a day
        <br />
        Upkeep: {cut.upkeep.toLowerCase()}
      </p>

      <button
        type="button"
        className="linkbtn"
        style={{ minHeight: 44, padding: 0, textDecoration: "underline" }}
        disabled={busy}
        aria-expanded={about === "history" ? undefined : fixing}
        onClick={() => {
          if (about !== "history") setFixing(!fixing);
          else if (keptId) save(() => setVerdict(keptId, "not_again", ""));
        }}
      >
        {wrong}
      </button>

      {fixing && about === "thickness" && (
        <Choices
          label="How thick is it?"
          info={HAIR_INFO.thickness}
          options={THICKNESS_OPTIONS}
          on={[thickness]}
          disabled={busy}
          onTap={(v) => save(() => setThickness(v))}
        />
      )}
      {fixing && about === "hair_type" && (
        <Choices
          label="Your hair type"
          info={HAIR_INFO.hairType}
          options={toChoices(hairTypes)}
          on={[hairType]}
          disabled={busy}
          onTap={(v) => save(() => setHairType(v))}
        />
      )}
      {fixing && typeof about === "object" && (
        <Choices
          label="Your face shape"
          options={[
            ...toChoices(faceShapes),
            { value: NOT_SURE, label: "Not sure" },
          ]}
          on={[about.faceShape]}
          disabled={busy}
          onTap={(v) => save(() => setFaceShape(v === NOT_SURE ? null : v))}
        />
      )}
      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}

      <div className="row">
        <Link href={`/you/barber?cut=${cut.id}`} className="btn compact">
          Barber card
        </Link>
        <button
          type="button"
          className="btn secondary compact"
          disabled={busy}
          onClick={() => save(() => addHaircut(cut.id))}
        >
          I got this today
        </button>
      </div>
    </div>
  );
}
