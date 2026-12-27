import {
  FEATURES,
  FEATURE_LABEL,
  type Cowlick,
  type Thickness,
  type Verdict,
} from "@/lib/hair/pick";

export const THICKNESS_OPTIONS: { value: Thickness; label: string }[] = [
  { value: "fine", label: "Fine" },
  { value: "medium", label: "Medium" },
  { value: "thick", label: "Thick" },
];

export const MINUTES_OPTIONS = [
  { value: 2, label: "2 or less" },
  { value: 5, label: "About 5" },
  { value: 10, label: "10 or more" },
];

export const COWLICK_OPTIONS: { value: Cowlick; label: string }[] = [
  { value: "front", label: "At the front" },
  { value: "crown", label: "At the crown" },
];

export const FEATURE_OPTIONS = FEATURES.map((f) => ({
  value: f,
  label: FEATURE_LABEL[f],
}));

export const VERDICT_OPTIONS: { value: Verdict; label: string }[] = [
  { value: "keep", label: "Keep" },
  { value: "change", label: "Change" },
  { value: "not_again", label: "Not again" },
];
