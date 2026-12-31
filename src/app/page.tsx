import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import CheckIn from "./CheckIn";
import OneThingCard from "./OneThingCard";
import TipDetails from "@/components/TipDetails";
import GoalForm from "./goal/GoalForm";
import { addDays, dayIn, daysBetween, formatDay } from "@/lib/day";
import { hasDate, inText, planFor, timeLeft, titleOf, type Goal } from "@/lib/goal";
import { loadGoal } from "@/lib/goal-load";
import { userTimeZone } from "@/lib/time-zone";
import { DAYS_BETWEEN_PHOTOS, lastFullSession } from "@/lib/photo-week";
import { isDue } from "@/lib/hair/ask";
import { isTrialDue } from "@/lib/look/ask";
import { oneThing } from "@/lib/one-thing";
import { isSpotDue, type Spot } from "@/lib/spot";
import { tipFor } from "@/lib/tip-cards";
import { loadCards, loadForOneThing } from "@/lib/tip-cards-load";
import { askAbout } from "@/lib/working";
import { TRACKED_COLUMNS, asTracked } from "@/lib/working-load";
import { tooEarlyUntil } from "@/lib/routine";
import { inOrder } from "@/lib/owned";
import { type Log } from "@/lib/types";

export const dynamic = "force-dynamic";

function photosLine(days: number | null): string {
  if (days === null) return "Take your first photos";
  if (days >= DAYS_BETWEEN_PHOTOS) return "Time for this week’s photos";
  if (days <= 0) return "Last photos: today";
  return `Last photos: ${days === 1 ? "yesterday" : `${days} days ago`}`;
}

// One line on where the plan is. The steps themselves are the check-in below.
function GoalCard({ goal, today }: { goal: Goal; today: string }) {
  let title = titleOf(goal);
  let line = "Same daily steps, no countdown.";
  if (hasDate(goal)) {
    if (goal.target_on < today) {
      title = `How was ${inText(goal)}?`;
      line = "Look back at what you did, and pick what’s next.";
    } else {
      title = `${title} · ${timeLeft(goal.target_on, today).toLowerCase()}`;
      line = `Now: ${planFor(goal.target_on, today)[0].title}`;
    }
  }
  return (
    <Link href="/goal" className="card link-row">
      <span>
        <strong>{title}</strong>
        <span className="muted tick-note">{line}</span>
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  );
}

async function TodayContent() {
  const supabase = await createClient();
  const zone = await userTimeZone();
  const today = dayIn(zone);

  const [
    week,
    stack,
    lastSession,
    haircut,
    beard,
    current,
    tips,
    forOneThing,
    spot,
  ] = await Promise.all([
    supabase
      .from("logs")
      .select("*")
      .gte("date", addDays(today, -6))
      .lte("date", today),
    supabase
      .from("stack_items")
      .select(TRACKED_COLUMNS)
      .is("ended_at", null)
      .eq("on_shelf", false)
      .order("created_at", { ascending: true }),
    lastFullSession(),
    supabase
      .from("haircuts")
      .select("cut_on, verdict")
      .order("cut_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("beard_trials")
      .select("started_on, verdict")
      .order("started_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    loadGoal(),
    loadCards(),
    loadForOneThing(),
    // The next one to ask about.
    supabase
      .from("spot_checks")
      .select("ask_on, outcome")
      .is("outcome", null)
      .order("ask_on")
      .limit(1)
      .maybeSingle(),
  ]);

  const logs = (week.data ?? []) as Log[];
  const todayLog = logs.find((l) => l.date === today);

  const ticks = todayLog
    ? await supabase
        .from("log_adherence")
        .select("stack_item_id, taken")
        .eq("log_id", todayLog.id)
    : { data: [], error: null };

  // A check-in drawn from a failed load would look unticked, and the next tap
  // would save it that way. Show the error on its own instead.
  const checkInError = week.error ?? stack.error ?? ticks.error;
  const items = asTracked(stack.data, zone);
  const toJudge = askAbout(items, today);

  const scan = lastSession.session;
  const scannedOn = scan && dayIn(zone, new Date(scan.captured_at));
  const sinceScan = scannedOn ? daysBetween(scannedOn, today) : null;
  // One per scan, until the next one is due. Picking from a half-loaded page
  // could suggest something the user already does.
  const thisWeek =
    scan &&
    scannedOn &&
    sinceScan! < DAYS_BETWEEN_PHOTOS &&
    !(checkInError ?? current.error ?? tips.error ?? forOneThing.error)
      ? oneThing({
          ...forOneThing,
          sessionId: scan.id,
          scannedOn,
          today,
          cards: tips.cards,
          items,
          goal: current.goal,
          checkInDays: logs.length,
          worseDays: logs.filter((l) => l.skin_change === "worse").length,
        })
      : null;
  const tip = tipFor(
    tips.cards,
    today,
    thisWeek && "card" in thisWeek ? thisWeek.card.id : undefined,
  );

  return (
    <>
      <div className="topbar">
        <h1>Today</h1>
        <span className="muted">{formatDay(today)}</span>
      </div>

      <LoadError
        error={
          checkInError ??
          current.error ??
          lastSession.error ??
          haircut.error ??
          beard.error ??
          tips.error ??
          forOneThing.error ??
          spot.error
        }
      />

      {current.goal && <GoalCard goal={current.goal} today={today} />}
      {!current.error && !current.asked && (
        <div className="card">
          <GoalForm today={today} />
        </div>
      )}

      {!checkInError && (
        <CheckIn
          key={today}
          date={today}
          initialSkin={todayLog?.skin_change ?? null}
          initialTaken={Object.fromEntries(
            (ticks.data ?? []).map((r) => [
              r.stack_item_id as string,
              r.taken as boolean,
            ]),
          )}
          items={inOrder(items).map((i) => ({
            id: i.id,
            product_name: i.product_name,
            schedule: i.schedule,
            tooEarlyUntil: tooEarlyUntil(i, today),
          }))}
          loggedToday={!!todayLog}
          otherDays={logs.filter((l) => l.date !== today).length}
        />
      )}

      {scan && thisWeek && (
        <OneThingCard week={thisWeek} sessionId={scan.id} />
      )}

      {tip && (
        <div className="card">
          <h2 className="card-title">Today’s tip</h2>
          <div className="routine-step tip-alone">
            <h3>{tip.title}</h3>
            <TipDetails card={tip} />
          </div>
          <Link href="/tips" className="muted">
            All tips ›
          </Link>
        </div>
      )}

      {/* Someone who dropped a goal isn't asked again at the top of the page. */}
      {!current.error && current.asked && !current.goal && (
        <Link href="/goal" className="card link-row">
          Pick something to get ready for
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {toJudge && (
        <Link href={`/compare/working/${toJudge.id}`} className="card link-row">
          <span>
            Is {toJudge.product_name} working?
            <span className="muted tick-note">
              See your photos from before and now.
            </span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {isDue(haircut.data, today) && (
        <Link href="/you/hair" className="card link-row">
          How did your haircut turn out?
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {isTrialDue(beard.data, today) && (
        <Link href="/you/beard" className="card link-row">
          How is your facial hair working out?
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {spot.data && isSpotDue(spot.data as Spot, today) && (
        <Link href="/spot" className="card link-row">
          How’s that spot doing?
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {!lastSession.error && (
        <Link href="/capture" className="card link-row">
          {photosLine(sinceScan)}
          <span aria-hidden="true">›</span>
        </Link>
      )}
    </>
  );
}

export default function TodayPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Suspense fallback={<h1>Today</h1>}>
          <TodayContent />
        </Suspense>
      </div>
      <TabBar />
    </div>
  );
}
