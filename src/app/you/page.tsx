import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { type StackItem } from "@/lib/types";
import StackManager from "./StackManager";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";

export const dynamic = "force-dynamic";

type Named = { display_name: string } | null;
type LatestReading = {
  face: Named;
  second_face: Named;
  skin: Named;
  hair: Named;
};

export default async function YouPage() {
  const supabase = await createClient();

  const [stack, latest] = await Promise.all([
    supabase
      .from("stack_items")
      .select("*")
      .order("created_at", { ascending: false }),
    // Two columns point at reference_face_shapes, so each join names its own.
    supabase
      .from("readings")
      .select(
        "face:reference_face_shapes!face_shape_primary_id(display_name), " +
          "second_face:reference_face_shapes!face_shape_secondary_id(display_name), " +
          "skin:reference_skin_types(display_name), " +
          "hair:reference_hair_types(display_name)",
      )
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const items = (stack.data ?? []) as StackItem[];
  const reading = latest.data as LatestReading | null;
  const facts = reading
    ? [
        ["Face shape", [reading.face, reading.second_face], "Not sure"],
        ["Hair type", [reading.hair], "Not set"],
        ["Skin type", [reading.skin], "Not set"],
      ].map(([label, values, empty]) => ({
        label: label as string,
        value: (values as Named[])
          .flatMap((v) => (v ? [v.display_name] : []))
          .join(", some ") || (empty as string),
      }))
    : [];

  return (
    <div className="app-shell">
      <div className="container">
        <h1>You</h1>
        <LoadError error={stack.error ?? latest.error} />

        {!latest.error && (
          <>
            <h2>About you</h2>
            <div className="card">
              {reading ? (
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
