"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { USED_FOR, guessKind, type UsedFor } from "@/lib/owned";
import type { Product } from "@/lib/routine";
import { SCHEDULE_LABEL, type Schedule } from "@/lib/types";
import { KindOptions } from "../AddProduct";
import { addOwned } from "../actions";
import { useSave } from "../hair/useSave";

// One product at a time, and the form clears for the next one. Typing the name
// fills in the rest where it can; anything the user picks wins over the guess.
export default function AddOwned({ products }: { products: Product[] }) {
  const router = useRouter();
  const id = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [when, setWhen] = useState<Schedule | null>(null);
  const [usedFor, setUsedFor] = useState<UsedFor | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const { busy, error, save } = useSave();

  const typed = name.trim();
  const kind =
    picked === null
      ? guessKind(typed, products)
      : (products.find((p) => p.category === picked) ?? null);
  const schedule = when ?? kind?.use_when ?? "am";

  async function add() {
    if (busy || !typed || !usedFor) return;
    const ok = await save(() =>
      addOwned({
        product_name: typed,
        product_category: kind?.category ?? null,
        schedule,
        used_for: usedFor,
      }),
    );
    if (!ok) return;
    setAdded(typed);
    setName("");
    setPicked(null);
    setWhen(null);
    setUsedFor(null);
    nameInput.current?.focus();
    router.refresh();
  }

  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <div className="field">
        <label htmlFor={`${id}-name`}>Product name</label>
        <input
          ref={nameInput}
          id={`${id}-name`}
          className="input"
          value={name}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setAdded(null);
          }}
          placeholder="As it says on the front"
        />
      </div>

      {typed && (
        <>
          <div className="field">
            <label htmlFor={`${id}-kind`}>What is it?</label>
            <select
              id={`${id}-kind`}
              className="select"
              value={kind?.category ?? ""}
              onChange={(e) => setPicked(e.target.value)}
            >
              <KindOptions products={products} />
            </select>
            <p className="muted" style={{ margin: "6px 0 0" }}>
              {picked !== null
                ? kind
                  ? `For example: ${kind.examples}.`
                  : "Mirror won’t know where it goes, so follow its label."
                : kind
                  ? "Mirror’s guess from the name. Change it if it’s wrong."
                  : "Mirror can’t tell from the name. Pick the closest one."}
            </p>
          </div>

          <div className="field">
            <label id={`${id}-used`}>How long have you used it?</label>
            <div
              className="scale wrap"
              role="group"
              aria-labelledby={`${id}-used`}
            >
              {USED_FOR.map((u) => (
                <button
                  key={u.value}
                  type="button"
                  className={usedFor === u.value ? "on" : ""}
                  aria-pressed={usedFor === u.value}
                  onClick={() => setUsedFor(u.value)}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>

          {usedFor && usedFor !== "not_yet" && (
            <div className="field">
              <label htmlFor={`${id}-when`}>When do you use it?</label>
              <select
                id={`${id}-when`}
                className="select"
                value={schedule}
                onChange={(e) => setWhen(e.target.value as Schedule)}
              >
                {Object.entries(SCHEDULE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {kind?.safety_warning && (
            <div className="banner warn">{kind.safety_warning}</div>
          )}
        </>
      )}

      {error && (
        <div className="banner danger" role="alert">
          That didn’t save: {error}
        </div>
      )}
      <button type="submit" className="btn" disabled={busy || !typed || !usedFor}>
        {busy ? "Adding…" : "Add it"}
      </button>
      <p className="muted save-status" role="status" style={{ margin: "8px 0 0" }}>
        {added ? `Added ${added}. What’s next?` : ""}
      </p>
    </form>
  );
}
