import LoadError from "@/components/LoadError";
import { createClient } from "@/lib/supabase/server";
import type { RoutineStep } from "@/lib/routine";

type Tip = Pick<RoutineStep, "id" | "title" | "body" | "basis" | "source_url"> & {
  how_to: string | null;
  how_to_basis: string | null;
  how_to_url: string | null;
  product: { examples: string } | null;
};

function Source({ href, name }: { href: string; name: string }) {
  return (
    <a className="muted" href={href} target="_blank" rel="noopener noreferrer">
      {name}
    </a>
  );
}

// What to put in this type of hair, and how. The same rows as the styling steps
// in the hair routine, which only shows them on the Extra setting. Someone
// looking at haircuts is asking about styling already, so here they always show.
export default async function StylingTips({
  hairType,
}: {
  hairType: { id: string; display_name: string };
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reference_routine_steps")
    .select(
      "id, title, body, basis, source_url, how_to, how_to_basis, how_to_url, " +
        "product:reference_products(examples)",
    )
    .eq("area", "hair")
    .eq("hair_type_id", hairType.id)
    .eq("shown_at", "extra")
    .order("step_order");
  if (error) return <LoadError error={error} />;
  const tips = (data ?? []) as unknown as Tip[];
  if (tips.length === 0) return null;

  return (
    <>
      <h2>Styling {hairType.display_name.toLowerCase()} hair</h2>
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          All optional.{tips.length > 1 && " Try one at a time."}
        </p>
        {tips.map((t) => (
          <div key={t.id} className="routine-step">
            <h3>{t.title}</h3>
            <p>{t.body}</p>
            {t.how_to && <p>{t.how_to}</p>}
            {t.product && (
              <p className="muted">For example: {t.product.examples}.</p>
            )}
            <Source href={t.source_url} name={t.basis} />
            {t.how_to_url && t.how_to_url !== t.source_url && (
              <>
                <span className="muted"> · </span>
                <Source href={t.how_to_url} name={t.how_to_basis!} />
              </>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
