"use client";

import FieldLabel, { type Info } from "@/components/FieldLabel";

// A labelled row of tap choices. One or many can be on; the caller decides.
export default function Choices<T extends string | number>({
  label,
  info,
  options,
  on,
  onTap,
  disabled,
}: {
  label: string;
  info?: Info;
  options: { value: T; label: string }[];
  on: T[];
  onTap: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="field" role="group" aria-label={label}>
      <FieldLabel label={label} info={info} />
      <div className="scale wrap">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={on.includes(o.value) ? "on" : ""}
            aria-pressed={on.includes(o.value)}
            disabled={disabled}
            onClick={() => onTap(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
