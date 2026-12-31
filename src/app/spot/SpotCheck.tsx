"use client";

import { useState } from "react";
import {
  adviceFor,
  lookOf,
  type AboutUser,
  type Look,
  type Sign,
  type SpotAdvice,
  type SpotAnswers,
} from "@/lib/spot";
import { formatShortDay } from "@/lib/day";
import Choices from "../you/hair/Choices";
import { useSave } from "../you/hair/useSave";
import { remindMe } from "./actions";
import Advice from "./Advice";

const SIGN_OPTIONS: { value: Sign | "none"; label: string }[] = [
  { value: "none", label: "None of these" },
  { value: "near_eye", label: "It’s near my eye" },
  { value: "spreading", label: "The redness is spreading" },
  { value: "fever", label: "I have a fever" },
  { value: "not_healing", label: "It won’t heal, or it bleeds" },
];
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
const NOTHING: SpotAnswers = {
  signs: null,
  whiteTip: null,
  deep: null,
  hurts: null,
};

export default function SpotCheck({
  rows,
  user,
  event,
  lately,
  asksOn,
}: {
  rows: SpotAdvice[];
  user: AboutUser;
  // An event close enough that a first try of something new is a bad idea.
  event: string | null;
  lately: { name: string; since: string }[];
  asksOn: string;
}) {
  const [a, setA] = useState(NOTHING);
  const [reminded, setReminded] = useState(false);
  const { busy, error, save } = useSave();

  function change(patch: Partial<SpotAnswers>) {
    setA({ ...a, ...patch });
    setReminded(false);
  }

  function tapSign(v: Sign | "none") {
    if (v === "none") return change({ signs: [] });
    const signs = a.signs ?? [];
    const next = signs.includes(v)
      ? signs.filter((s) => s !== v)
      : [...signs, v];
    // Taking the last one back is not the same as saying "none of these".
    change({ signs: next.length > 0 ? next : null });
  }

  const yesNo = (key: "whiteTip" | "deep" | "hurts", label: string) => (
    <Choices
      label={label}
      options={YES_NO}
      on={a[key] === null ? [] : [a[key] ? "yes" : "no"]}
      onTap={(v) => change({ [key]: v === "yes" })}
    />
  );

  const look = lookOf(a);
  const what: Look | Sign[] | null =
    a.signs && a.signs.length > 0 ? a.signs : look;
  const answer = what && adviceFor(rows, what, user);

  return (
    <>
      <div className="card">
        <Choices
          label="First, is any of this true?"
          options={SIGN_OPTIONS}
          on={a.signs?.length === 0 ? ["none"] : (a.signs ?? [])}
          onTap={tapSign}
        />
        {a.signs?.length === 0 && (
          <>
            {yesNo("whiteTip", "Does it have a white tip?")}
            {yesNo("deep", "Is it deep, like a lump under the skin?")}
            {yesNo("hurts", "Does it hurt?")}
          </>
        )}
      </div>

      <div aria-live="polite">
        {what && !answer && (
          <div className="banner danger">
            Mirror can’t show its advice for this right now. If it’s deep,
            painful, spreading, near your eye or won’t heal, see a doctor.
          </div>
        )}
        {answer && (
          <>
            <h2>{look ? "Tonight" : "This needs a doctor"}</h2>
            <div className="card">
              {answer.swapped && (
                <p className="muted" style={{ marginTop: 0 }}>
                  {answer.swapped}
                </p>
              )}
              {answer.tonight.map((r) => (
                <Advice key={r.id} row={r} />
              ))}
              {event && look === "red_bump" && !answer.swapped && (
                <p className="muted" style={{ marginBottom: 0 }}>
                  With {event} this close, only use this if your skin already
                  knows it. If it would be your first time, leave the spot
                  alone.
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {answer && look && (
        <>
          <div className="card">
            {reminded ? (
              <p style={{ margin: 0, fontSize: 15 }} role="status">
                Saved. Mirror will ask on {formatShortDay(asksOn)}. Until then,
                there’s no need to keep checking it.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={busy}
                  onClick={async () => {
                    if (await save(() => remindMe(look))) setReminded(true);
                  }}
                >
                  {busy ? "Saving…" : "Ask me about it in a week"}
                </button>
                {error && (
                  <div
                    className="banner danger"
                    role="alert"
                    style={{ margin: "12px 0 0" }}
                  >
                    That didn’t save: {error}
                  </div>
                )}
              </>
            )}
          </div>

          <h2>After it’s gone</h2>
          <div className="card">
            {answer.after.map((r) => (
              <Advice key={r.id} row={r} />
            ))}
            {lately.length > 0 && (
              <div className="routine-step">
                <h3>New on your skin in the last 6 weeks</h3>
                <p>
                  {lately
                    .map((i) => `${i.name}, since ${formatShortDay(i.since)}`)
                    .join(". ")}
                  .
                </p>
                <p className="muted">
                  From your own list. The timing alone doesn’t mean it caused
                  this.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
