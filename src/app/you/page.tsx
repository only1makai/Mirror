import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import {
  PRODUCT_COLUMNS,
  WITH_PRODUCT,
  withStartDay,
  type Product,
  type RoutineStep,
  type TypeOption,
} from "@/lib/routine";
import { userTimeZone } from "@/lib/time-zone";
import Routine from "./Routine";
import StackManager, { type ListedItem } from "./StackManager";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";

export const dynamic = "force-dynamic";

type Named = { display_name: string } | null;
type LatestReading = {
  face: Named;
  second_face: Named;
  skin: Named;
  hair: Named;
  skin_type_id: string | null;
  skin_is_sensitive: boolean;
  hair_type_id: string | null;
};

export default async function YouPage() {
  const supabase = await createClient();

  const zone = await userTimeZone();
  const today = dayIn(zone);

  const [stack, latest, steps, products, skinTypes, hairTypes] =
    await Promise.all([
    supabase
      .from("stack_items")
      .select(`*, ${WITH_PRODUCT}`)
      .order("created_at", { ascending: false }),
    // Two columns point at reference_face_shapes, so each join names its own.
    supabase
      .from("readings")
      .select(
        "face:reference_face_shapes!face_shape_primary_id(display_name), " +
          "second_face:reference_face_shapes!face_shape_secondary_id(display_name), " +
          "skin:reference_skin_types(display_name), " +
          "hair:reference_hair_types(display_name), " +
          "skin_type_id, skin_is_sensitive, hair_type_id",
      )
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("reference_routine_steps").select("*").order("step_order"),
    supabase
      .from("reference_products")
      .select(PRODUCT_COLUMNS)
      .not("area", "is", null)
      .order("name"),
    supabase.from("reference_skin_types").select("id, display_name").order("id"),
    supabase.from("reference_hair_types").select("id, display_name").order("id"),
  ]);

  const routineError =
    steps.error ?? products.error ?? skinTypes.error ?? hairTypes.error;
  const items = withStartDay(
    (stack.data ?? []) as unknown as Omit<ListedItem, "counted_from">[],
    zone,
  );
  const active = items.filter((i) => !i.ended_at);
  const kinds = (products.data ?? []) as Product[];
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
        <LoadError error={stack.error ?? latest.error ?? routineError} />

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

        {/* Without the product list, every step would offer to add something
            already in use, so a failed load hides this instead. */}
        {!latest.error && !stack.error && !routineError && (
          <>
            <h2>Your routine</h2>
            <p className="muted">
              Change one thing at a time, so you can tell what worked.
              Sunscreen is the exception: start it any time.
            </p>
            {(["skin", "hair"] as const).map((area) => (
              <Routine
                key={area}
                area={area}
                types={
                  ((area === "skin" ? skinTypes : hairTypes).data ??
                    []) as TypeOption[]
                }
                savedType={
                  (area === "skin"
                    ? reading?.skin_type_id
                    : reading?.hair_type_id) ?? null
                }
                isSensitive={reading?.skin_is_sensitive ?? false}
                steps={(steps.data ?? []) as RoutineStep[]}
                products={kinds}
                active={active}
                today={today}
              />
            ))}
          </>
        )}

        {!stack.error && (
          <StackManager
            active={active}
            ended={items.filter((i) => i.ended_at)}
            products={kinds}
            today={today}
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
