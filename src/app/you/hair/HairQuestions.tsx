"use client";

import { useState } from "react";
import type { Cowlick, Feature, Thickness } from "@/lib/hair/pick";
import type { Option } from "@/lib/hair/load";
import Choices from "./Choices";
import {
  COWLICK_OPTIONS,
  FEATURE_OPTIONS,
  HAIR_INFO,
  MINUTES_OPTIONS,
  THICKNESS_OPTIONS,
} from "./options";
import { saveHairAnswers, type HairAnswers } from "./actions";
import { useSave } from "./useSave";

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
}

export default function HairQuestions({
  hairTypes,
  initial,
}: {
  hairTypes: Option[];
  initial: Partial<HairAnswers>;
}) {
  const [hairType, setHairType] = useState(initial.hair_type_id);
  const [thickness, setThickness] = useState<Thickness | undefined>(
    initial.thickness,
  );
  const [minutes, setMinutes] = useState(initial.styling_minutes);
  const [cowlicks, setCowlicks] = useState<Cowlick[]>(initial.cowlicks ?? []);
  const [likes, setLikes] = useState<Feature[]>(initial.likes ?? []);
  const [nevers, setNevers] = useState<Feature[]>(initial.nevers ?? []);
  const { busy, error, save } = useSave();

  async function submit() {
    if (!hairType || !thickness || !minutes) return;
    const ok = await save(() =>
      saveHairAnswers({
        hair_type_id: hairType,
        thickness,
        styling_minutes: minutes,
        cowlicks,
        likes,
        nevers,
      }),
    );
    // The picks these answers change are at the top of the page.
    if (ok) window.scrollTo({ top: 0 });
  }

  return (
    <div>
      <Choices
        label="Your hair type"
        info={HAIR_INFO.hairType}
        options={hairTypes.map((h) => ({ value: h.id, label: h.display_name }))}
        on={hairType ? [hairType] : []}
        onTap={setHairType}
      />
      <Choices
        label="How thick is it?"
        info={HAIR_INFO.thickness}
        options={THICKNESS_OPTIONS}
        on={thickness ? [thickness] : []}
        onTap={setThickness}
      />
      <Choices
        label="Minutes you’ll style it on a normal morning"
        info={HAIR_INFO.minutes}
        options={MINUTES_OPTIONS}
        on={minutes ? [minutes] : []}
        onTap={setMinutes}
      />
      <Choices
        label="Any cowlicks? Skip this if you have none."
        info={HAIR_INFO.cowlicks}
        options={COWLICK_OPTIONS}
        on={cowlicks}
        onTap={(v) => setCowlicks(toggle(cowlicks, v))}
      />
      {/* Nothing can be in both lists, so choosing it in one takes it out of
          the other. */}
      <Choices
        label="What do you like? Pick any."
        info={HAIR_INFO.likes}
        options={FEATURE_OPTIONS}
        on={likes}
        onTap={(v) => {
          setLikes(toggle(likes, v));
          setNevers(nevers.filter((n) => n !== v));
        }}
      />
      <Choices
        label="What do you never want? Pick any."
        info={HAIR_INFO.nevers}
        options={FEATURE_OPTIONS}
        on={nevers}
        onTap={(v) => {
          setNevers(toggle(nevers, v));
          setLikes(likes.filter((l) => l !== v));
        }}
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
        disabled={busy || !hairType || !thickness || !minutes}
      >
        {busy ? "Saving…" : "Show my cuts"}
      </button>
    </div>
  );
}
