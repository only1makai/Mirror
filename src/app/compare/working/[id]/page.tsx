import Link from "next/link";
import { notFound } from "next/navigation";
import LoadError from "@/components/LoadError";
import PhotoPair from "@/components/PhotoPair";
import TabBar from "@/components/TabBar";
import { dayIn, formatDay, formatShortDay } from "@/lib/day";
import { judgeOn } from "@/lib/routine";
import { userTimeZone } from "@/lib/time-zone";
import { SKIN_CHANGES, SKIN_CHANGE_LABEL } from "@/lib/types";
import {
  USE_CHECK_INS,
  alsoChanged,
  canJudge,
  compareSkin,
  isReady,
  lastDay,
  skinBeforeFrom,
  usage,
  whenFrom,
  type Day,
  type TrackedItem,
} from "@/lib/working";
import { loadDays, loadPair, loadTracked } from "@/lib/working-load";
import VerdictQuestion from "./VerdictQuestion";

export const dynamic = "force-dynamic";

const TEXT = { margin: 0, fontSize: 15, lineHeight: 1.5 };

async function ProductContent({ id }: { id: string }) {
  const zone = await userTimeZone();
  const today = dayIn(zone);
  const { items, error } = await loadTracked(zone);
  if (error) return <LoadError error={error} />;
  const item = items.find((i) => i.id === id);
  if (!item || !canJudge(item)) notFound();

  const start = item.counted_from;
  const end = lastDay(item, today);
  const ready = isReady(item, today);
  const [photos, checkIns] = await Promise.all([
    loadPair(start, end, zone),
    USE_CHECK_INS
      ? loadDays(id, start, end)
      : { days: [] as Day[], error: null },
  ]);

  const { pair } = photos;
  // Skin taps say nothing about hair, and nothing shows before its date.
  const skin =
    USE_CHECK_INS &&
    ready &&
    !checkIns.error &&
    item.product?.area === "skin"
      ? compareSkin(checkIns.days, start, end)
      : null;
  // From the earliest day anything on this page is compared with.
  const from = [
    start,
    ...(pair ? [pair.before.day] : []),
    ...(skin?.status === "ready" ? [skinBeforeFrom(start)] : []),
  ].sort()[0];
  const others = alsoChanged(items, item, from, end);

  return (
    <>
      <h1>{item.product_name}</h1>
      <p className="muted">
        Started {formatShortDay(start)}
        {item.ended_at && `, ended ${formatShortDay(item.ended_at)}`}.{" "}
        <TimingLine item={item} ready={ready} />
      </p>

      <LoadError error={photos.error ?? checkIns.error} />

      {!photos.error && (
        <div className="card">
          <h2 className="card-title">Before and now</h2>
          {pair ? (
            <>
              <PhotoPair pair={pair} caption={(day) => whenFrom(day, start)} />
              {pair.beforeIsLate && (
                <p className="muted" style={{ margin: "10px 0 0" }}>
                  You have no photos from before you started, so the first ones
                  after it stand in. Some change may already have happened.
                </p>
              )}
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              {item.ended_at
                ? "There aren’t two sets of photos from around the time you used this."
                : "This needs two sets of photos, with one taken after you started. Your next weekly photos will count."}
            </p>
          )}
        </div>
      )}

      {ready && item.product && !item.product.is_habit && (
        <p style={{ ...TEXT, margin: "0 0 14px" }}>
          <strong>What to look for:</strong> {item.product.judge_by}
        </p>
      )}

      {USE_CHECK_INS && !checkIns.error && (
        <CheckInCard item={item} skin={skin} days={checkIns.days} end={end} />
      )}

      {others.length > 0 && (
        <div className="card">
          <h2 className="card-title">What else changed</h2>
          <p className="muted" style={{ margin: "0 0 8px" }}>
            Any difference could come from these too.
          </p>
          <ul className="barber-list">
            {others.map((o) => (
              <li key={`${o.name} ${o.what} ${o.day}`}>
                {o.name}, {o.what} {formatShortDay(o.day)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {ready && (
        <div className="card">
          <VerdictQuestion
            id={item.id}
            verdict={item.verdict}
            canEnd={!item.ended_at}
          />
        </div>
      )}
    </>
  );
}

function TimingLine({ item, ready }: { item: TrackedItem; ready: boolean }) {
  const day = judgeOn(item);
  if (ready) return "That’s long enough to tell.";
  if (item.ended_at) return "That wasn’t long enough to tell.";
  return `Too early to tell until ${formatDay(day!)}, so a difference now may not mean much.`;
}

// Counts of the user's own taps, with nothing added up into one number.
function CheckInCard({
  item,
  skin,
  days,
  end,
}: {
  item: TrackedItem;
  skin: ReturnType<typeof compareSkin> | null;
  days: Day[];
  end: string;
}) {
  const { ticked, filled } = usage(days, item.counted_from, end);
  const wash = item.schedule === "wash";
  let used = "You haven’t ticked this off yet, so Mirror can’t tell how often you used it.";
  if (ticked > 0) {
    used = wash
      ? `You ticked it off on ${ticked} wash ${ticked === 1 ? "day" : "days"}.`
      : `You ticked it off on ${ticked} of the ${filled} ${filled === 1 ? "day" : "days"} you filled in your routine.`;
    if (!wash && ticked * 2 < filled) {
      used += " That’s less than half, so it may not have had a fair try.";
    }
  }

  return (
    <div className="card">
      <h2 className="card-title">From your check-ins</h2>
      <p style={TEXT}>{used}</p>
      {skin?.status === "ready" && (
        <>
          <table className="day-counts">
            <caption>Your skin compared with the day before</caption>
            <thead>
              <tr>
                <th scope="col">You tapped</th>
                <th scope="col">4 weeks before</th>
                <th scope="col">{item.ended_at ? "Last 4 weeks of use" : "Last 4 weeks"}</th>
              </tr>
            </thead>
            <tbody>
              {SKIN_CHANGES.map((c) => (
                <tr key={c}>
                  <th scope="row">{SKIN_CHANGE_LABEL[c]}</th>
                  <td>
                    {skin.before[c]} of {skin.before.answered} days
                  </td>
                  <td>
                    {skin.after[c]} of {skin.after.answered} days
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ margin: "10px 0 0" }}>
            This is one person with other things going on, so it can’t prove
            what caused a change.
          </p>
        </>
      )}
      {skin && skin.status !== "ready" && (
        <p className="muted" style={{ margin: "10px 0 0" }}>
          {skin.status === "none_before"
            ? "There aren’t enough skin check-ins from the four weeks before you started to compare with."
            : item.ended_at
              ? "There aren’t enough skin check-ins from while you used it to compare."
              : "Your skin check-ins show up here once you’ve done about four a week for four weeks."}
        </p>
      )}
    </div>
  );
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/compare/working" className="muted">
          ‹ Is this working?
        </Link>
        <ProductContent id={id} />
      </div>
      <TabBar />
    </div>
  );
}
