import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { dayIn, formatDay, formatShortDay } from "@/lib/day";
import {
  hasDate,
  inText,
  keptCutId,
  planFor,
  timeLeft,
  titleOf,
  type DatedGoal,
  type PlanStep,
} from "@/lib/goal";
import { loadGoal } from "@/lib/goal-load";
import { loadPair } from "@/lib/working-load";
import {
  WITH_PRODUCT,
  judgeOn,
  tooEarlyUntil,
  withStartDay,
  type RoutineItem,
} from "@/lib/routine";
import { userTimeZone } from "@/lib/time-zone";
import { type StackItem } from "@/lib/types";
import LoadError from "@/components/LoadError";
import PhotoPair from "@/components/PhotoPair";
import TabBar from "@/components/TabBar";
import ChangeGoal from "./ChangeGoal";
import GoalForm from "./GoalForm";
import NextGoal from "./NextGoal";

export const dynamic = "force-dynamic";

const TEXT = { margin: 0, fontSize: 15, lineHeight: 1.5 };

async function GoalContent() {
  const supabase = await createClient();
  const zone = await userTimeZone();
  const today = dayIn(zone);

  const [{ goal, error }, stack, haircuts] = await Promise.all([
    loadGoal(),
    supabase
      .from("stack_items")
      .select(
        `id, product_name, schedule, started_at, created_at, ${WITH_PRODUCT}`,
      )
      .is("ended_at", null)
      .eq("on_shelf", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("haircuts")
      .select("haircut_id, verdict, cut:reference_haircuts(display_name)")
      .order("cut_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  const loadError = error ?? stack.error ?? haircuts.error;
  if (loadError) return <LoadError error={loadError} />;

  if (!goal) {
    return (
      <div className="card">
        <GoalForm today={today} />
      </div>
    );
  }

  const items = withStartDay(
    (stack.data ?? []) as unknown as (Omit<RoutineItem, "counted_from"> &
      Pick<StackItem, "started_at" | "created_at">)[],
    zone,
  );
  const cuts = (haircuts.data ?? []) as unknown as {
    haircut_id: string;
    verdict: string | null;
    cut: { display_name: string } | null;
  }[];
  const keptId = keptCutId(cuts);
  const keptCut =
    cuts.find((c) => c.haircut_id === keptId)?.cut?.display_name ?? null;

  if (hasDate(goal) && goal.target_on < today) {
    return (
      <Finished
        goal={goal}
        items={items}
        keptCut={keptCut}
        today={today}
        zone={zone}
      />
    );
  }

  const waiting = items.filter((i) => tooEarlyUntil(i, today));

  return (
    <>
      <div className="card">
        <div className="topbar">
          <h2 className="card-title">{titleOf(goal)}</h2>
          {hasDate(goal) && (
            <span className="muted">{timeLeft(goal.target_on, today)}</span>
          )}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          {hasDate(goal)
            ? `${formatDay(goal.target_on)}. The plan works back from this day. Missed days don’t change it.`
            : "Your daily steps and weekly photos, with no countdown."}
        </p>
      </div>

      {hasDate(goal) &&
        planFor(goal.target_on, today, keptCut).map((stage, i) => (
          <section key={stage.id} className="card">
            <p className="tip-kind" style={{ margin: "0 0 4px" }}>
              {i === 0 && stage.from <= today
                ? stage.to === today
                  ? "Today"
                  : `Now, until ${formatShortDay(stage.to)}`
                : `${formatShortDay(stage.from)} to ${formatShortDay(stage.to)}`}
            </p>
            <h2 className="card-title" style={{ marginBottom: 0 }}>
              {stage.title}
            </h2>
            {stage.steps.map((s) => (
              <Step key={s.text} step={s} />
            ))}
          </section>
        ))}

      {!hasDate(goal) && (
        <Link href="/" className="card link-row">
          Today’s steps
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {waiting.length > 0 && (
        <>
          <h2>Still too early to tell</h2>
          <div className="card">
            {waiting.map((i) => {
              const day = judgeOn(i);
              if (!day) return null;
              return (
                <div key={i.id} className="list-item">
                  <div>
                    <div style={{ fontWeight: 600 }}>{i.product_name}</div>
                    <div className="muted">
                      You can judge it from {formatShortDay(day)}
                      {hasDate(goal) &&
                        (day <= goal.target_on
                          ? `, in time for ${inText(goal)}`
                          : `, which is after ${inText(goal)}`)}
                      .
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <h2>Change of plans?</h2>
      <ChangeGoal key={`${goal.id} ${goal.target_on}`} goal={goal} today={today} />
    </>
  );
}

function Step({ step }: { step: PlanStep }) {
  return (
    <div className="routine-step">
      <p style={{ marginTop: 0 }}>
        {/* A plain link when it points into a page: the router looks for the
            spot while the page is still loading, and lands at the top. */}
        {step.href?.includes("#") ? (
          <a href={step.href}>{step.text}</a>
        ) : step.href ? (
          <Link href={step.href}>{step.text}</Link>
        ) : (
          step.text
        )}
      </p>
      {step.source ? (
        <a
          className="muted"
          href={step.source}
          target="_blank"
          rel="noopener noreferrer"
        >
          {step.basis}
        </a>
      ) : (
        <span className="muted">{step.basis}</span>
      )}
    </div>
  );
}

// Looks back at what the user did, never at how they looked.
async function Finished({
  goal,
  items,
  keptCut,
  today,
  zone,
}: {
  goal: DatedGoal;
  items: RoutineItem[];
  keptCut: string | null;
  today: string;
  zone: string;
}) {
  const supabase = await createClient();
  const [days, steps, photos] = await Promise.all([
    supabase
      .from("logs")
      .select("id", { count: "exact", head: true })
      .gte("date", goal.started_on)
      .lte("date", goal.target_on),
    supabase
      .from("log_adherence")
      .select("log_id, logs!inner(date)", { count: "exact", head: true })
      .eq("taken", true)
      .gte("logs.date", goal.started_on)
      .lte("logs.date", goal.target_on),
    loadPair(goal.started_on, goal.target_on, zone),
  ]);
  const error = days.error ?? steps.error;
  const judged = items.filter(
    (i) => judgeOn(i) && !tooEarlyUntil(i, today),
  );
  const n = days.count ?? 0;
  const m = steps.count ?? 0;

  return (
    <>
      <div className="card">
        <h2 className="card-title">{titleOf(goal)}</h2>
        <p className="muted" style={{ margin: "0 0 12px" }}>
          {formatShortDay(goal.started_on)} to {formatShortDay(goal.target_on)}
        </p>
        {error ? (
          <LoadError error={error} />
        ) : (
          <p style={TEXT}>
            {n > 0
              ? `You checked in on ${n} ${n === 1 ? "day" : "days"} and ticked off ${m} ${m === 1 ? "step" : "steps"}.`
              : "The day has come and gone. Everything you set up is still here."}
          </p>
        )}
        {keptCut && (
          <p style={{ ...TEXT, marginTop: 10 }}>
            The haircut you’re keeping: {keptCut}.
          </p>
        )}
        {judged.length > 0 && (
          <p style={{ ...TEXT, marginTop: 10 }}>
            Used long enough to judge:{" "}
            {judged.map((i) => i.product_name).join(", ")}. Keep the ones you
            think worked, and <Link href="/you">end the rest</Link>.
          </p>
        )}
      </div>

      {photos.pair ? (
        <div className="card">
          <h2 className="card-title">Before and after</h2>
          <PhotoPair pair={photos.pair} />
        </div>
      ) : (
        <>
          <LoadError error={photos.error} />
          <Link href="/compare" className="card link-row">
            See your photos side by side
            <span aria-hidden="true">›</span>
          </Link>
        </>
      )}

      <h2>What’s next?</h2>
      <NextGoal today={today} />
    </>
  );
}

export default function GoalPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/" className="muted">
          ‹ Today
        </Link>
        <h1>Your goal</h1>
        <GoalContent />
      </div>
      <TabBar />
    </div>
  );
}
