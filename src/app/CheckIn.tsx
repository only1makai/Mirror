"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  SKIN_CHANGES,
  SKIN_CHANGE_LABEL,
  type SkinChange,
  type StackItem,
} from "@/lib/types";
import { TIME_ZONE_COOKIE, dayIn, formatShortDay } from "@/lib/day";
import { saveCheckIn } from "./actions";

type Item = Pick<StackItem, "id" | "product_name" | "schedule"> & {
  // The day it can be judged, or null once that day has come.
  tooEarlyUntil: string | null;
};

export default function CheckIn({
  date,
  initialSkin,
  initialTaken,
  items,
  loggedToday,
  otherDays,
}: {
  date: string;
  initialSkin: SkinChange | null;
  initialTaken: Record<string, boolean>;
  items: Item[];
  loggedToday: boolean;
  // Days with a check-in among the six before today.
  otherDays: number;
}) {
  const router = useRouter();
  const [skin, setSkin] = useState(initialSkin);
  const [taken, setTaken] = useState(initialTaken);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [err, setErr] = useState<string | null>(null);
  const [checkedIn, setCheckedIn] = useState(loggedToday);

  // What to send: everything touched so far, at its latest value. Saves run
  // one after another, so two quick taps can't arrive in the wrong order, and
  // a retry only has to send this once.
  const touched = useRef<{
    skin?: SkinChange | null;
    taken?: Record<string, boolean>;
  }>({});
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);

  // Returns false when the page is showing a day that isn't today, and asks
  // the server for the right one. Happens on a first visit from an unknown
  // time zone, and when a phone reopens the app where it was left last night.
  const isToday = useCallback(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    document.cookie = `${TIME_ZONE_COOKIE}=${zone}; path=/; max-age=31536000; samesite=lax`;
    if (dayIn(zone) === date) return true;
    router.refresh();
    return false;
  }, [date, router]);

  // The refresh above replaces this whole component when the day changes, so
  // this message only stays up if the phone's own clock is on another day.
  function canSave() {
    if (isToday()) return true;
    setErr("this page and your phone disagree on today’s date.");
    return false;
  }

  useEffect(() => {
    isToday();
    const onVisible = () => {
      if (document.visibilityState === "visible") isToday();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [isToday]);

  function save() {
    const { skin: s, taken: t } = touched.current;
    const input = {
      date,
      ...(s !== undefined && { skin_change: s }),
      ...(t && {
        adherence: items.map((i) => ({ stack_item_id: i.id, taken: !!t[i.id] })),
      }),
    };
    setErr(null);
    setStatus("saving");
    pending.current += 1;
    queue.current = queue.current.then(async () => {
      let error: string | null = null;
      try {
        const res = await saveCheckIn(input);
        if (!res.ok) error = res.error ?? "Save failed";
      } catch {
        error = "No connection";
      }
      pending.current -= 1;
      if (!error) setCheckedIn(true);
      // Only the last save in line speaks for what's on screen: it carries
      // every earlier tap too.
      if (pending.current > 0) return;
      setErr(error);
      setStatus(error ? "idle" : "saved");
    });
  }

  function tapSkin(value: SkinChange) {
    if (!canSave()) return;
    // A second tap on the same answer takes it back.
    const next = skin === value ? null : value;
    setSkin(next);
    touched.current.skin = next;
    save();
  }

  function setItems(changes: Record<string, boolean>) {
    if (!canSave()) return;
    const next = { ...taken, ...changes };
    setTaken(next);
    touched.current.taken = next;
    save();
  }

  const days = otherDays + (checkedIn ? 1 : 0);
  const morning = items.filter(
    (i) => i.schedule !== "pm" && i.schedule !== "wash",
  );
  const night = items.filter((i) => i.schedule === "pm");
  const wash = items.filter((i) => i.schedule === "wash");
  const morningDone = morning.every((i) => taken[i.id]);

  const row = (i: Item) => (
    <label key={i.id} className="tick">
      <input
        type="checkbox"
        checked={!!taken[i.id]}
        onChange={(e) => setItems({ [i.id]: e.target.checked })}
      />
      <span>
        {i.product_name}
        {i.schedule === "both" && (
          <span className="muted"> · morning and night</span>
        )}
        {i.tooEarlyUntil && (
          <span className="muted tick-note">
            Too early to tell until {formatShortDay(i.tooEarlyUntil)}
          </span>
        )}
      </span>
    </label>
  );

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>
        {days === 0
          ? "A few taps and you’re done."
          : `You’ve checked in ${days} of the last 7 days.`}
      </p>

      <div className="card">
        <h2 id="skin-question" className="card-title">
          How’s your skin compared with yesterday?
        </h2>
        <div className="scale" role="group" aria-labelledby="skin-question">
          {SKIN_CHANGES.map((c) => (
            <button
              key={c}
              type="button"
              className={skin === c ? "on" : ""}
              aria-pressed={skin === c}
              onClick={() => tapSkin(c)}
            >
              {SKIN_CHANGE_LABEL[c]}
            </button>
          ))}
        </div>
        {skin === "worse" && (
          <p style={{ margin: "12px 0 0", fontSize: 15 }}>
            <Link href="/spot">Is it a pimple? See what to do tonight</Link>
          </p>
        )}
      </div>

      <div className="card">
        {items.length === 0 ? (
          <>
            <h2 className="card-title">Your routine</h2>
            <p className="muted" style={{ margin: 0 }}>
              <Link href="/you">See the routine for your skin and hair</Link>,
              and what you add shows up here to tick off.
            </p>
          </>
        ) : (
          <>
            {morning.length > 0 && (
              <>
                <div className="topbar">
                  <h2 className="card-title">This morning</h2>
                  {morning.length > 1 && !morningDone && (
                    <button
                      type="button"
                      className="btn secondary compact"
                      onClick={() =>
                        setItems(
                          Object.fromEntries(morning.map((i) => [i.id, true])),
                        )
                      }
                    >
                      Did it all
                    </button>
                  )}
                </div>
                {morning.map(row)}
              </>
            )}
            {night.length > 0 && (
              <>
                <h2
                  className="card-title"
                  style={{ marginTop: morning.length > 0 ? 16 : 0 }}
                >
                  Tonight
                </h2>
                {night.map(row)}
              </>
            )}
            {wash.length > 0 && (
              <>
                <h2
                  className="card-title"
                  style={{
                    marginTop: morning.length + night.length > 0 ? 16 : 0,
                  }}
                >
                  If you wash your hair today
                </h2>
                {wash.map(row)}
              </>
            )}
          </>
        )}
      </div>

      {err ? (
        <div className="banner danger" role="alert">
          That didn’t save: {err}{" "}
          <button type="button" className="linkbtn" onClick={() => canSave() && save()}>
            Try again
          </button>
        </div>
      ) : (
        <p className="muted save-status" role="status">
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
        </p>
      )}
    </>
  );
}
