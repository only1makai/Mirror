import Link from "next/link";
import LoadError from "@/components/LoadError";
import TabBar from "@/components/TabBar";
import { dayIn, formatShortDay } from "@/lib/day";
import { judgeOn } from "@/lib/routine";
import { userTimeZone } from "@/lib/time-zone";
import {
  VERDICT_SAID,
  canJudge,
  isReady,
  type TrackedItem,
} from "@/lib/working";
import { loadTracked } from "@/lib/working-load";

export const dynamic = "force-dynamic";

function statusLine(item: TrackedItem, today: string): string {
  if (item.verdict && item.verdict_on) {
    return `You said ${VERDICT_SAID[item.verdict]}, ${formatShortDay(item.verdict_on)}`;
  }
  const day = judgeOn(item);
  if (!isReady(item, today)) {
    return item.ended_at
      ? "Ended before it was long enough to tell"
      : `Too early to tell until ${formatShortDay(day!)}`;
  }
  return `Long enough to tell since ${formatShortDay(day!)}`;
}

function Rows({ items, today }: { items: TrackedItem[]; today: string }) {
  return items.map((i) => (
    <Link
      key={i.id}
      href={`/compare/working/${i.id}`}
      className="card link-row"
    >
      <span>
        <strong>{i.product_name}</strong>
        <span className="muted tick-note">{statusLine(i, today)}</span>
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  ));
}

async function WorkingContent() {
  const zone = await userTimeZone();
  const today = dayIn(zone);
  const { items: all, error } = await loadTracked(zone);
  if (error) return <LoadError error={error} />;

  const items = all.filter(canJudge);
  const using = items.filter((i) => !i.ended_at);
  const ended = items.filter((i) => i.ended_at);
  const ready = using.filter((i) => isReady(i, today));
  const early = using.filter((i) => !isReady(i, today));

  if (items.length === 0) {
    return (
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          <Link href="/you">Add a product you use</Link>, and the day you
          started it. Your photos from before and after line up here.
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="muted">
        Your photos from before each product, next to your latest. You decide if
        it’s working.
      </p>
      {ready.length > 0 && <h2>Long enough to tell</h2>}
      <Rows items={ready} today={today} />
      {early.length > 0 && <h2>Give it time</h2>}
      <Rows items={early} today={today} />
      {ended.length > 0 && <h2>Ended</h2>}
      <Rows items={ended} today={today} />
    </>
  );
}

export default function WorkingPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/compare" className="muted">
          ‹ Progress
        </Link>
        <h1>Is this working?</h1>
        <WorkingContent />
      </div>
      <TabBar />
    </div>
  );
}
