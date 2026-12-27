import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadHair, nameOf } from "@/lib/hair/load";
import { type StackItem } from "@/lib/types";
import StackManager from "./StackManager";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";

export const dynamic = "force-dynamic";

export default async function YouPage() {
  const supabase = await createClient();

  const [stack, hair, latest] = await Promise.all([
    supabase
      .from("stack_items")
      .select("*")
      .order("created_at", { ascending: false }),
    loadHair(),
    supabase
      .from("readings")
      .select("skin:reference_skin_types(display_name)")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const items = (stack.data ?? []) as StackItem[];
  const aboutError = hair.error ?? latest.error;
  const skin = (latest.data as { skin: { display_name: string } | null } | null)
    ?.skin;
  const facts =
    hair.hasReading || hair.profile
      ? [
          {
            label: "Face shape",
            value:
              hair.faceShapeIds
                .map((id) => nameOf(hair.faceShapes, id))
                .join(", some ") || "Not sure",
          },
          {
            label: "Hair type",
            value: nameOf(hair.hairTypes, hair.hairTypeId) ?? "Not set",
          },
          { label: "Skin type", value: skin?.display_name ?? "Not set" },
        ]
      : [];

  return (
    <div className="app-shell">
      <div className="container">
        <h1>You</h1>
        <LoadError error={stack.error ?? aboutError} />

        {!aboutError && (
          <>
            <h2>About you</h2>
            <div className="card">
              {facts.length > 0 ? (
                facts.map((f) => (
                  <div key={f.label} className="list-item">
                    <span className="muted">{f.label}</span>
                    <span>{f.value}</span>
                  </div>
                ))
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  Your face shape, hair type and skin type show up here once you
                  save them after a <Link href="/capture">scan</Link>.
                </p>
              )}
            </div>

            <h2>Your look</h2>
            <Link href="/you/hair" className="card link-row">
              {hair.profile ? "Cuts for your hair" : "Find cuts for your hair"}
              <span aria-hidden="true">›</span>
            </Link>
            {hair.profile && (
              <Link href="/you/barber" className="card link-row">
                Barber card
                <span aria-hidden="true">›</span>
              </Link>
            )}
          </>
        )}

        {!stack.error && (
          <StackManager
            active={items.filter((i) => !i.ended_at)}
            ended={items.filter((i) => i.ended_at)}
          />
        )}

        <Link href="/account" className="card link-row">
          Account
          <span aria-hidden="true">›</span>
        </Link>
      </div>
      <TabBar />
    </div>
  );
}
