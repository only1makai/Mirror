"use client";

import { useId, useState, type ReactNode } from "react";
import type { UpcomingEvent } from "@/lib/goal-load";
import {
  EFFORTS,
  type Habit,
  type Product,
  type RoutineArea,
  type RoutineItem,
  type RoutineSettings,
  type RoutineStep,
  type TypeOption,
} from "@/lib/routine";
import { useSave } from "./hair/useSave";
import { saveRoutineSettings } from "./actions";
import Routine from "./Routine";

// The setting and both routines together, so a tap changes the steps at once.
export default function RoutineSection({
  saved,
  areas,
  children,
  ...rest
}: {
  saved: RoutineSettings;
  areas: { area: RoutineArea; types: TypeOption[]; savedType: string | null }[];
  // The heading and the look picks, above the setting.
  children: ReactNode;
  isSensitive: boolean;
  steps: RoutineStep[];
  kinds: (Product | Habit)[];
  active: RoutineItem[];
  shelf: RoutineItem[];
  // The haircut to style, when the one they picked needs it.
  cutToStyle: string | null;
  event: UpcomingEvent | null;
  today: string;
}) {
  const id = useId();
  const [settings, setSettings] = useState(saved);
  const { busy, error, save } = useSave();

  async function change(next: RoutineSettings) {
    // Ignored, not disabled, so a keyboard keeps its place while this saves.
    if (busy) return;
    const before = settings;
    setSettings(next);
    // On a failed save, go back to what a reload would show.
    if (!(await save(() => saveRoutineSettings(next)))) setSettings(before);
  }

  return (
    <>
      <div>
        {children}
        <fieldset className="card effort">
          <legend className="card-title">How many steps do you want?</legend>
          <div className="scale">
            {EFFORTS.map((e) => (
              <label key={e.value} className={settings.effort === e.value ? "on" : ""}>
                <input
                  type="radio"
                  name={`${id}-effort`}
                  checked={settings.effort === e.value}
                  onChange={() => change({ ...settings, effort: e.value })}
                />
                {e.label}
              </label>
            ))}
          </div>
          <p style={{ margin: "12px 0 0", fontSize: 15, lineHeight: 1.5 }}>
            {EFFORTS.find((e) => e.value === settings.effort)?.adds}
          </p>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            More steps, never harsher ones. Going back keeps everything you
            already use.
          </p>
          {error && (
            <div
              className="banner danger"
              role="alert"
              style={{ margin: "12px 0 0" }}
            >
              That didn’t save: {error}
            </div>
          )}
        </fieldset>
      </div>

      {areas.map((a) => (
        <Routine
          key={a.area}
          {...a}
          {...rest}
          settings={settings}
          onHelp={(helps_with) => change({ ...settings, helps_with })}
          onExtra={() => change({ ...settings, effort: "extra" })}
        />
      ))}
    </>
  );
}
