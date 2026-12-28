import type { Proportions } from "@/lib/shape/measure";

export function nameIn(
  shapes: { id: string; display_name: string }[],
  id: string,
): string {
  return (shapes.find((s) => s.id === id)?.display_name ?? id).toLowerCase();
}

// To the nearest half, because the photos aren't more exact than that.
const outOfTen = (share: number) => String(Math.round(share * 20) / 2);

// Facts about this face only. Nothing here says what it should be.
export function inWords(p: Proportions): { label: string; value: string }[] {
  return [
    { label: "Across your cheekbones", value: "10" },
    { label: "Hairline to chin", value: outOfTen(p.length) },
    { label: "Across your forehead", value: outOfTen(p.forehead) },
    { label: "Across your jaw", value: outOfTen(p.jaw) },
  ];
}
