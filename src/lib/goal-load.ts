import "server-only";
import { createClient } from "@/lib/supabase/server";
import { hasDate, inText, type Goal } from "@/lib/goal";

// The newest row is the current goal. `asked` is false until the user has
// picked one for the first time, so Today knows whether to ask.
export async function loadGoal() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("goals")
    .select("id, kind, name, target_on, started_on, ended_on")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const newest = data as Goal | null;
  return {
    goal: newest && !newest.ended_on ? newest : null,
    asked: !!newest,
    error,
  };
}

// The event a new product has to fit in before, for the add form.
export type UpcomingEvent = { name: string; on: string };

export function upcoming(
  goal: Goal | null,
  today: string,
): UpcomingEvent | null {
  return goal && hasDate(goal) && goal.target_on >= today
    ? { name: inText(goal), on: goal.target_on }
    : null;
}
