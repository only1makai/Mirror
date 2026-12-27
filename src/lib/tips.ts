// The one tip on Today. A fixed list, so the same day always shows the same
// tip and every line can be checked against the page it came from. Tips are
// general care advice only: nothing here reads the user's photos or face.
//
// Adding one: it needs a source that says it, and `basis` names whose advice
// it is, so habit or opinion is never passed off as research.

export type Tip = { text: string; basis: string; href: string };

const AAD_SKIN =
  "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men";
const AAD_HAIR =
  "https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips";
const BASIS = "Dermatologist advice (AAD)";

const TIPS: Tip[] = [
  {
    text: "Going outside today? Use a water-resistant sunscreen, SPF 30 or higher.",
    basis: BASIS,
    href: AAD_SKIN,
  },
  {
    text: "Put moisturizer on while your skin is still damp from washing.",
    basis: BASIS,
    href: AAD_SKIN,
  },
  {
    text: "Towel drying? Wrap your hair and let the towel soak up the water. Rough rubbing can damage it.",
    basis: BASIS,
    href: AAD_HAIR,
  },
  {
    text: "Wash your face with a mild cleanser and lukewarm water, not hot.",
    basis: BASIS,
    href: AAD_SKIN,
  },
  {
    text: "Shampoo goes on your scalp, not down the whole length of your hair.",
    basis: BASIS,
    href: AAD_HAIR,
  },
  {
    text: "Shaving today? Wet your skin and hair first to soften it, and change the blade after five to seven shaves.",
    basis: BASIS,
    href: AAD_SKIN,
  },
  {
    text: "Worked out? Wash your face afterwards.",
    basis: BASIS,
    href: AAD_SKIN,
  },
  {
    text: "Conditioner goes on the ends if your hair is fine or straight, and on the full length if it’s dry or curly.",
    basis: BASIS,
    href: AAD_HAIR,
  },
];

export function tipFor(day: string): Tip {
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return TIPS[n % TIPS.length];
}
