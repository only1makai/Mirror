import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadHair, nameOf } from "@/lib/hair/load";
import { loadBeardPick } from "@/lib/look/load";
import { inPlay, needsStyling } from "@/lib/look/picks";
import { dayIn, formatShortDay } from "@/lib/day";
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
import FoldRow from "./FoldRow";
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
    beard,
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
    loadBeardPick(),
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

  const worn = inPlay(hair.haircuts);
  const cut = worn && hair.cuts.find((c) => c.id === worn.haircut_id);
  const ownsSomething = active.length + shelf.length > 0;

  return (
    <div className="app-shell wide">
      <div className="container">
        <h1>You</h1>
        <LoadError
          error={
            stack.error ??
            aboutError ??
            routineError ??
            beard.error ??
            lastScan.error
          }
        />

        {scannedToday && (
          <Link href="/" className="card link-row">
            See your one thing this week
            <span aria-hidden="true">›</span>
          </Link>
        )}

        {!aboutError &&
          (facts.length > 0 ? (
            <dl className="card facts" aria-label="About you">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt className="muted">{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="card muted">
              Your face shape, hair type and skin type show up here once you
              save them after your <Link href="/capture">weekly photos</Link>.
            </p>
          ))}

        <div className="dash">
          <div>
            {!stack.error && (
              <StackManager
                active={active}
                ended={items.filter((i) => i.ended_at && !i.on_shelf)}
                products={kinds}
                event={event}
                today={today}
              >
                <Link href="/you/shelf" className="card link-row">
                  <span>
                    {ownsSomething
                      ? "Your mornings and nights"
                      : "Start with what you own"}
                    <span className="muted tick-note">
                      {ownsSomething
                        ? "What goes on when, in order, and what’s missing."
                        : "Add what’s on your shelf before you buy anything."}
                    </span>
                  </span>
                  <span aria-hidden="true">›</span>
                </Link>
              </StackManager>
            )}
          </div>

          {/* Without the product list, every step would offer to add something
              already in use, so a failed load hides this instead. */}
          {!aboutError && !stack.error && !routineError && (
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
              cutToStyle={cut && needsStyling(cut) ? cut.display_name : null}
              event={event}
              today={today}
            >
              <h2>Your routine</h2>
              <p className="muted">
                Change one thing at a time, so you can tell what worked.
                Sunscreen is the exception: start it any time.
              </p>
              {!beard.error && !cut && !beard.style && (
                <Link href="/look" className="card link-row">
                  <span>
                    Pick a haircut or facial hair
                    <span className="muted tick-note">
                      What you go with on Your look shows up here.
                    </span>
                  </span>
                  <span aria-hidden="true">›</span>
                </Link>
              )}
              {(cut || beard.style) && (
                <div className="card">
                  <h3 className="routine-label" style={{ margin: 0 }}>
                    From Your look
                  </h3>
                  {cut && (
                    <FoldRow
                      title={cut.display_name}
                      note={
                        <p className="muted">Haircut · {cut.upkeep}</p>
                      }
                    >
                      <p className="muted">
                        Last cut {formatShortDay(worn.cut_on)}.{" "}
                        {needsStyling(cut)
                          ? "Its styling steps are under your hair type below."
                          : "It holds with little or no styling."}
                      </p>
                      <Link href="/you/barber">Barber card</Link>
                    </FoldRow>
                  )}
                  {beard.style && (
                    <FoldRow
                      title={beard.style.display_name}
                      note={
                        <p className="muted">
                          Facial hair · {beard.style.upkeep}
                        </p>
                      }
                    >
                      <p>{beard.style.how}</p>
                      <a
                        className="muted"
                        href={beard.style.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {beard.style.basis}
                      </a>
                    </FoldRow>
                  )}
                  <Link href="/look" className="inline-link">
                    Change your picks
                  </Link>
                </div>
              )}
            </RoutineSection>
          )}
        </div>

        <Link href="/account" className="card link-row">
          Account
          <span aria-hidden="true">›</span>
        </Link>
      </div>
      <TabBar />
    </div>
  );
}
