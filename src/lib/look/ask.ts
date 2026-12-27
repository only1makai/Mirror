import { isDue } from "@/lib/hair/ask";
import type { Verdict } from "@/lib/hair/pick";

// A style gets the same two weeks a haircut does, and is asked about once.
export function isTrialDue(
  newest: { started_on: string; verdict: Verdict | null } | null | undefined,
  today: string,
): boolean {
  return isDue(
    newest && { cut_on: newest.started_on, verdict: newest.verdict },
    today,
  );
}
