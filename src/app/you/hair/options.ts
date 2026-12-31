import type { Info } from "@/components/FieldLabel";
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

// What each question means and how to find the answer yourself. Each one says
// what the answer changes, so people can tell which ones are worth a look in
// the mirror.
export const HAIR_INFO = {
  hairType: {
    text: [
      "The shape your hair dries into on its own. Wash it, skip the products and let it air dry.",
      "Straight hangs flat. Wavy bends into a loose S. Curly forms loops. Coily forms small, tight coils.",
    ],
    source: { name: "WebMD", href: "https://www.webmd.com/beauty/hair-types" },
  },
  thickness: {
    text: [
      "How full your hair is, not how long. Look in a mirror when it’s dry, at the part where it’s longest. Very short hair shows scalp on anyone.",
      "Fine: you see scalp without moving your hair. Medium: you see it once you move your hair a little. Thick: it’s hard to see even then.",
    ],
    source: {
      name: "Healthline",
      href: "https://www.healthline.com/health/hair-density",
    },
  },
  minutes: {
    text: [
      "Drying, product and shaping, added up. Count a normal morning, not one when you have extra time.",
      "Cuts that need longer than this are left out.",
    ],
  },
  cowlicks: {
    text: [
      "A patch that grows its own way, so it sticks up, splits or swirls however you comb it. The most common spot is the crown, at the top of the back of your head.",
      "Look at your front hairline in a mirror, and take a photo from behind for the crown. Mirror’s three photos don’t show the crown, so it can’t fill this in for you.",
    ],
    source: {
      name: "Healthline",
      href: "https://www.healthline.com/health/beauty-skin-care/cowlick",
    },
  },
  likes: {
    text: [
      "Cuts with these are shown first. Skip it if you don’t mind.",
      "A fringe is hair that falls over your forehead, also called bangs. Natural texture means your own wave or curl is left to show.",
    ],
  },
  nevers: {
    text: [
      "Cuts with any of these are never shown. The more you pick, the fewer cuts are left.",
    ],
  },
} satisfies Record<string, Info>;
