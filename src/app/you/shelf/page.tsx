import type { ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { daysBetween, dayIn, formatShortDay } from "@/lib/day";
import { loadGoal, upcoming } from "@/lib/goal-load";
import {
  dayPlan,
  findGap,
  holdReason,
  inOrder,
  problemsIn,
  type Fix,
} from "@/lib/owned";
import {
  GENTLE_START,
  PRODUCT_COLUMNS,
  WITH_PRODUCT,
  withStartDay,
  type Basic,
  type Habit,
  type Product,
  type RoutineSettings,
  type RoutineStep,
} from "@/lib/routine";
import { userTimeZone } from "@/lib/time-zone";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import type { ListedItem } from "../StackManager";
import AddOwned from "./AddOwned";
import ChangeButton from "./ChangeButton";

export const dynamic = "force-dynamic";

const FIX_LABEL: Record<Fix, string> = {
  to_night: "Move to night",
  to_morning: "Move to morning",
  put_away: "Put it away for now",
};

const BASIC_LABEL: Record<Basic, string> = {
  cleanser: "A gentle cleanser",
  moisturizer: "A moisturizer",
  sunscreen: "Sunscreen, SPF 30 or higher",
};

// How long a new night treatment stays at every other night. The advice is to
// start that way; the four weeks are Mirror's own pick.
const SLOW_START_DAYS = 28;

async function ShelfContent() {
  const supabase = await createClient();
  const zone = await userTimeZone();
  const today = dayIn(zone);

  const [stack, latest, steps, products, current, saved] = await Promise.all([
    supabase
      .from("stack_items")
      .select(`*, ${WITH_PRODUCT}`)
      .is("ended_at", null)
      .order("created_at", { ascending: true }),
    supabase
      .from("readings")
      .select("skin_type_id, skin_is_sensitive")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("reference_routine_steps").select("*").order("step_order"),
    supabase
      .from("reference_products")
      .select(PRODUCT_COLUMNS)
      .or("area.not.is.null,is_habit.is.true")
      .order("name"),
    loadGoal(),
    supabase.from("routine_settings").select("effort, helps_with").maybeSingle(),
  ]);

  // Every line below depends on all of these, so a part that failed to load
  // could turn into wrong advice.
  const error =
    stack.error ??
    latest.error ??
    steps.error ??
    products.error ??
    current.error ??
    saved.error;
  if (error) return <LoadError error={error} />;

  const items = withStartDay(
    (stack.data ?? []) as unknown as Omit<ListedItem, "counted_from">[],
    zone,
  );
  const kinds = (products.data ?? []) as (Product | Habit)[];
  const situation = {
    active: items.filter((i) => !i.on_shelf),
    shelf: items.filter((i) => i.on_shelf),
    steps: (steps.data ?? []) as RoutineStep[],
    settings: (saved.data as RoutineSettings | null) ?? GENTLE_START,
    isSensitive: latest.data?.skin_is_sensitive ?? false,
    event: upcoming(current.goal, today),
    today,
  };
  const { active, event } = situation;
  const plan = dayPlan(active);
  const problems = problemsIn(active, situation.isSensitive);
  const { gap, heldFor } = findGap({
    ...situation,
    kinds,
    skinType: (latest.data?.skin_type_id as string | null) ?? null,
  });
  // The missing basic has its own card with its own button.
  const shelf = inOrder(
    items.filter((i) => i.on_shelf && i.id !== gap?.owned?.id),
  );

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>
        Add what you already have before you buy anything. Mirror puts it in
        order and names the one thing you’re missing.
      </p>
      <AddOwned products={kinds.filter((k): k is Product => !k.is_habit)} />

      {problems.length > 0 && (
        <>
          <h2>Worth changing</h2>
          <div className="card">
            {problems.map((p) => (
              <div key={p.item.id} className="routine-step">
                <p>{p.text}</p>
                <Basis basis={p.basis} source={p.source} />
                <div style={{ marginTop: 10 }}>
                  <ChangeButton
                    id={p.item.id}
                    change={p.fix}
                    label={FIX_LABEL[p.fix]}
                    name={p.item.product_name}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {items.length > 0 && (
        <>
          <h2>What’s missing</h2>
          <div className="card">
            {gap ? (
              <div className="routine-step">
                <h3>
                  {gap.owned?.product_name ??
                    gap.step?.title ??
                    BASIC_LABEL[gap.basic]}
                </h3>
                <p>
                  {gap.owned
                    ? `You already own it, so there’s nothing to buy. It’s your missing ${gap.basic}.`
                    : (gap.step?.body ?? "Any one made for your face will do.")}
                </p>
                {gap.wait && (
                  <p className="hold-note">
                    Start it from {formatShortDay(gap.wait.until)}, when you can
                    judge {gap.wait.name}.
                  </p>
                )}
                {!gap.owned && gap.kind && (
                  <p className="muted">For example: {gap.kind.examples}.</p>
                )}
                {!gap.owned && gap.step && (
                  <Basis basis={gap.step.basis} source={gap.step.source_url} />
                )}
                {gap.owned && (
                  <div style={{ marginTop: 10 }}>
                    <ChangeButton
                      id={gap.owned.id}
                      change="start"
                      label={gap.wait ? "Start anyway" : "Start today"}
                      name={gap.owned.product_name}
                      main={!gap.wait}
                    />
                  </div>
                )}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 15 }}>
                {heldFor && event
                  ? `A ${heldFor}, but save it for after ${event.name}. Nothing to buy now.`
                  : "Nothing. You have a cleanser, a moisturizer and sunscreen, so there’s nothing to buy."}
              </p>
            )}
          </div>
        </>
      )}

      <Order title="Your morning" items={plan.morning} today={today} />
      <Order title="Your night" items={plan.night} today={today} />
      <Order title="When you wash your hair" items={plan.wash} today={today} />
      {active.length > 0 && (
        <p className="muted">
          These are the same steps you tick off on <Link href="/">Today</Link>.
          To stop using something, go to <Link href="/you">You</Link>.
        </p>
      )}

      {shelf.length > 0 && (
        <>
          <h2>Not using yet</h2>
          <div className="card">
            {shelf.map((i) => {
              const hold = holdReason(i, situation);
              return (
                <div key={i.id} className="routine-step">
                  <h3>{i.product_name}</h3>
                  {i.product && i.product.name !== i.product_name && (
                    <p className="muted">{i.product.name}</p>
                  )}
                  {hold && <p className="hold-note">{hold}</p>}
                  <div className="routine-head">
                    <ChangeButton
                      id={i.id}
                      change="start"
                      label={hold ? "Start anyway" : "Start today"}
                      name={i.product_name}
                    />
                    <ChangeButton
                      id={i.id}
                      change="remove"
                      label="Remove"
                      name={i.product_name}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="muted">
            Start one new thing at a time, so you can tell what it did.
          </p>
        </>
      )}
    </>
  );
}

function Order({
  title,
  items,
  today,
}: {
  title: string;
  items: ListedItem[];
  today: string;
}) {
  if (items.length === 0) return null;
  return (
    <>
      <h2>{title}</h2>
      <ol className="card in-order">
        {items.map((i) => (
          <li key={i.id}>
            <strong>{i.product_name}</strong>
            <span className="muted tick-note">{howTo(i, today)}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function howTo({ product, counted_from }: ListedItem, today: string): ReactNode {
  if (!product) return "Mirror doesn’t know this one, so follow its label.";
  if (product.is_habit) return "A quick fix";
  if (product.is_prescription) return "The way your doctor told you to use it";
  return [
    product.name,
    product.rinse_off === true && "rinse it off",
    product.rinse_off === false && "leave it on",
    product.night_only &&
      daysBetween(counted_from, today) < SLOW_START_DAYS &&
      "every other night at first",
  ]
    .filter(Boolean)
    .join(" · ");
}

function Basis({ basis, source }: { basis: string; source?: string }) {
  return source ? (
    <a className="muted" href={source} target="_blank" rel="noopener noreferrer">
      {basis}
    </a>
  ) : (
    <span className="muted">{basis}</span>
  );
}

export default function ShelfPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/you" className="muted">
          ‹ You
        </Link>
        <h1>What you own</h1>
        <ShelfContent />
      </div>
      <TabBar />
    </div>
  );
}
