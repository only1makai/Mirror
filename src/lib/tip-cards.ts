import type { Habit, Product } from "@/lib/routine";

// Every tip Mirror gives on Today comes from a card: a row in
// reference_tip_cards (0016_tip_cards.sql) that says how good the evidence is,
// what can go wrong, where it comes from and when that page was last read. The
// database refuses a card that is missing any of those.

// About the evidence for the advice, never about the user.
export const VERDICTS = [
  {
    value: "works",
    label: "Works",
    means:
      "Good studies in people, or clear advice from dermatologists or dentists.",
  },
  {
    value: "small",
    label: "Small evidence",
    means: "A small or weak study, or only opinion. The card says which.",
  },
  {
    value: "quick",
    label: "Quick fix",
    means: "It does something, and wears off within hours or a day.",
  },
  {
    value: "skip",
    label: "Skip",
    means: "No effect, or more risk than it’s worth.",
  },
  {
    value: "doctor",
    label: "Doctor first",
    means: "Not something to sort out by yourself.",
  },
] as const;
export type Verdict = (typeof VERDICTS)[number]["value"];

export const verdictLabel = (card: Pick<TipCard, "topic" | "verdict">) =>
  card.topic === "teeth" && card.verdict === "doctor"
    ? "Dentist first"
    : VERDICTS.find((x) => x.value === card.verdict)!.label;

// Teeth has its own page and isn't here: those cards show only to someone who
// turned them on.
export const TOPICS = [
  { value: "skin", label: "Skin" },
  { value: "hair", label: "Hair" },
  { value: "eyes", label: "Under your eyes" },
  { value: "face", label: "Puffy face" },
  { value: "habits", label: "Habits" },
  { value: "popular", label: "Popular online" },
] as const;

export type TipCard = {
  id: string;
  topic: (typeof TOPICS)[number]["value"] | "teeth";
  verdict: Verdict;
  title: string;
  tip: string;
  claim: string;
  evidence: string;
  timing: string;
  risk: string;
  basis: string;
  source_url: string;
  evidence_url: string | null;
  third_url: string | null;
  checked_on: string;
  is_daily: boolean;
  offer_when:
    | "event_week"
    | "missing"
    | "few_check_ins"
    | "treatment"
    | "always"
    | null;
  week_order: number | null;
  covered_by: string[];
  // The kind it asks the user to start, if any.
  product: Product | Habit | null;
};

// The same day always shows the same tip, or the next one along when that tip
// is already on the page as this week's one thing.
export function tipFor(
  cards: TipCard[],
  day: string,
  shownId?: string,
): TipCard | null {
  const daily = cards.filter((c) => c.is_daily);
  if (daily.length === 0) return null;
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const tip = daily[n % daily.length];
  return tip.id === shownId ? daily[(n + 1) % daily.length] : tip;
}
