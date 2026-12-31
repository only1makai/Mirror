import LoadError from "@/components/LoadError";
import TabBar from "@/components/TabBar";
import { dayIn } from "@/lib/day";
import { tooCloseToStart } from "@/lib/goal";
import { loadGoal, upcoming } from "@/lib/goal-load";
import { WITH_PRODUCT, withStartDay, type RoutineItem } from "@/lib/routine";
import {
  firstAsk,
  startedLately,
  type Spot,
  type SpotAdvice,
} from "@/lib/spot";
import { createClient } from "@/lib/supabase/server";
import { userTimeZone } from "@/lib/time-zone";
import type { StackItem } from "@/lib/types";
import SavedSpots from "./SavedSpots";
import SpotCheck from "./SpotCheck";

export const dynamic = "force-dynamic";

// A treatment someone has never used, for the "is the event too close" check.
const NEW_TREATMENT = {
  area: "skin",
  never_wait: false,
  ok_before_event: false,
  is_habit: false,
} as const;

export default async function SpotPage() {
  const supabase = await createClient();
  const zone = await userTimeZone();
  const today = dayIn(zone);

  const [advice, saved, stack, reading, current] = await Promise.all([
    supabase.from("reference_spot_advice").select("*").order("part_order"),
    supabase
      .from("spot_checks")
      .select("id, look, seen_on, ask_on, outcome")
      .order("seen_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("stack_items")
      .select(`*, ${WITH_PRODUCT}`)
      .is("ended_at", null)
      .order("created_at"),
    supabase
      .from("readings")
      .select("skin_is_sensitive")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    loadGoal(),
  ]);

  const rows = (advice.data ?? []) as SpotAdvice[];
  const inUse = withStartDay(
    (stack.data ?? []) as unknown as (Omit<RoutineItem, "counted_from"> &
      Pick<StackItem, "started_at" | "created_at" | "product_category"> & {
        on_shelf?: boolean;
      })[],
    zone,
    // 0015_own_products adds on_shelf for things owned but not used yet. Read
    // this way, the page is right with or without that column.
  ).filter((i) => !i.on_shelf);
  const event = upcoming(current.goal, today);

  return (
    <div className="app-shell">
      <div className="container">
        <h1>Spot check</h1>
        <p className="muted">
          For one spot you know is a pimple. Mirror can’t tell you what a spot
          is, so if you’re not sure, ask a doctor.
        </p>
        <LoadError
          error={
            advice.error ??
            saved.error ??
            stack.error ??
            reading.error ??
            current.error
          }
        />

        {!saved.error && (
          <SavedSpots
            spots={(saved.data ?? []) as Spot[]}
            rows={rows}
            today={today}
          />
        )}

        {!advice.error && (
          <SpotCheck
            rows={rows}
            user={{
              isSensitive: reading.data?.skin_is_sensitive ?? false,
              inUse: inUse.map((i) => ({
                name: i.product_name,
                category: i.product_category,
              })),
            }}
            event={
              event && tooCloseToStart(NEW_TREATMENT, today, event.on)
                ? event.name
                : null
            }
            lately={startedLately(inUse, today).map((i) => ({
              name: i.product_name,
              since: i.counted_from,
            }))}
            asksOn={firstAsk(today)}
          />
        )}
      </div>
      <TabBar />
    </div>
  );
}
