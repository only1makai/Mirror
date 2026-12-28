import type { BeardNever, Coverage } from "@/lib/look/beard";

export const COVERAGE_OPTIONS: { value: Coverage; label: string }[] = [
  { value: "even", label: "Evenly" },
  { value: "patchy_cheeks", label: "Patchy on the cheeks" },
  { value: "chin_moustache", label: "Mostly chin and upper lip" },
  { value: "thin", label: "Thin or patchy all over" },
];

export const TRIM_OPTIONS = [
  { value: 1, label: "Once a week" },
  { value: 3, label: "A few times a week" },
  { value: 7, label: "Most days" },
];

export const NEVER_OPTIONS: { value: BeardNever; label: string }[] = [
  { value: "clean_shaven", label: "Clean shaven" },
  { value: "moustache", label: "A moustache" },
  { value: "longer_chin", label: "Length at the chin" },
];
