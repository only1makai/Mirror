import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadHair, nameOf } from "@/lib/hair/load";
import { dayIn } from "@/lib/day";
import { loadGoal, upcoming } from "@/lib/goal-load";
import {
  GENTLE_START,
  PRODUCT_COLUMNS,
  WITH_PRODUCT,
  withStartDay,
  type Habit,
  type Product,
  type RoutineSettings,
  type RoutineStep,
  type TypeOption,
} from "@/lib/routine";
import { lastFullSession } from "@/lib/photo-week";
import { userTimeZone } from "@/lib/time-zone";
import RoutineSection from "./RoutineSection";
import StackManager, { type ListedItem } from "./StackManager";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";

export const dynamic = "force-dynamic";

type Named = { display_name: string } | null;
type LatestReading = {
  skin: Named;
  skin_type_id: string | null;
  skin_is_sensitive: boolean;
};

const LOOK_CARDS = [
  { href: "/you/beard", label: "Facial hair" },
  { href: "/you/brows", label: "Brows and lashes" },
  { href: "/you/glasses", label: "Glasses" },
  { href: "/you/teeth", label: "Teeth (optional)" },
];

export default async function YouPage() {
  const supabase = await createClient();

  const zone = await userTimeZone();
  const today = dayIn(zone);

  const [
    stack,
    hair,
    latest,
    steps,
    products,
    skinTypes,
    hairTypes,
    current,
    settings,
    lastScan,
  ] = await Promise.all([
    supabase
      .from("stack_items")
      .select(`*, ${WITH_PRODUCT}`)
      .order("created_at", { ascending: false }),
    loadHair(),
    supabase
      .from("readings")
      .select(
        "skin:reference_skin_types(display_name), " +
          "skin_type_id, skin_is_sensitive",
      )
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("reference_routine_steps").select("*").order("step_order"),
    supabase
      .from("reference_products")
      .select(PRODUCT_COLUMNS)
      .or("area.not.is.null,is_habit.is.true")
      .order("name"),
    supabase.from("reference_skin_types").select("id, display_name").order("id"),
    supabase.from("reference_hair_types").select("id, display_name").order("id"),
    loadGoal(),
    supabase
      .from("routine_settings")
      .select("effort, helps_with")
      .maybeSingle(),
    lastFullSession(),
  ]);

  // Saving a scan lands here, and the pick it brings is on Today.
  const scannedToday =
    !!lastScan.session &&
    dayIn(zone, new Date(lastScan.session.captured_at)) === today;
  const routineError =
    steps.error ??
    products.error ??
    skinTypes.error ??
    hairTypes.error ??
    current.error ??
    settings.error;
  const event = upcoming(current.goal, today);
  const items = withStartDay(
    (stack.data ?? []) as unknown as Omit<ListedItem, "counted_from">[],
    zone,
  );
  const active = items.filter((i) => !i.ended_at && !i.on_shelf);
  const shelf = items.filter((i) => !i.ended_at && i.on_shelf);
  const allKinds = (products.data ?? []) as (Product | Habit)[];
  const kinds = allKinds.filter((k): k is Product => !k.is_habit);
  const reading = latest.data as LatestReading | null;
  const aboutError = hair.error ?? latest.error;
  const facts =
    hair.hasReading || hair.profile || hair.hasShapeScan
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
          { label: "Skin type", value: reading?.skin?.display_name ?? "Not set" },
        ]
      : [];

  return (
    <div className="app-shell">
      <div className="container">
        <h1>You</h1>
        <LoadError
          error={stack.error ?? aboutError ?? routineError ?? lastScan.error}
        />

        {scannedToday && (
          <Link href="/" className="card link-row">
            See your one thing this week
            <span aria-hidden="true">›</span>
          </Link>
        )}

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
                  save them after your <Link href="/capture">weekly photos</Link>.
                </p>
              )}
            </div>

            <h2>Your look</h2>
            <Link href="/you/shape" className="card link-row">
              {hair.hasShapeScan ? "Scan your face shape again" : "Find your face shape"}
              <span aria-hidden="true">›</span>
            </Link>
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
            {LOOK_CARDS.map((c) => (
              <Link key={c.href} href={c.href} className="card link-row">
                {c.label}
                <span aria-hidden="true">›</span>
              </Link>
            ))}
          </>
        )}

        {/* Without the product list, every step would offer to add something
            already in use, so a failed load hides this instead. */}
        {!aboutError && !stack.error && !routineError && (
          <>
            <h2>Your routine</h2>
            <p className="muted">
              Change one thing at a time, so you can tell what worked.
              Sunscreen is the exception: start it any time.
            </p>
            <Link href="/you/shelf" className="card link-row">
              <span>
                {active.length + shelf.length > 0
                  ? "Your mornings and nights"
                  : "Start with what you own"}
                <span className="muted tick-note">
                  {active.length + shelf.length > 0
                    ? "What goes on when, in order, and what’s missing."
                    : "Add what’s on your shelf before you buy anything."}
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
            <RoutineSection
              saved={(settings.data as RoutineSettings | null) ?? GENTLE_START}
              areas={[
                {
                  area: "skin",
                  types: (skinTypes.data ?? []) as TypeOption[],
                  savedType: reading?.skin_type_id ?? null,
                },
                {
                  area: "hair",
                  types: (hairTypes.data ?? []) as TypeOption[],
                  savedType: hair.hairTypeId ?? null,
                },
              ]}
              isSensitive={reading?.skin_is_sensitive ?? false}
              steps={(steps.data ?? []) as RoutineStep[]}
              kinds={allKinds}
              active={active}
              shelf={shelf}
              event={event}
              today={today}
            />
          </>
        )}

        {!stack.error && (
          <StackManager
            active={active}
            ended={items.filter((i) => i.ended_at && !i.on_shelf)}
            products={kinds}
            event={event}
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
