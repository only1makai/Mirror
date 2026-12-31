import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import { loadHair, nameOf } from "@/lib/hair/load";
import { loadBeardPick } from "@/lib/look/load";
import { inPlay } from "@/lib/look/picks";

export const dynamic = "force-dynamic";

async function LookContent() {
  const [hair, beard] = await Promise.all([loadHair(), loadBeardPick()]);
  const error = hair.error ?? beard.error;
  if (error) return <LoadError error={error} />;

  const cut = inPlay(hair.haircuts);
  const shapes = hair.faceShapeIds
    .map((id) => nameOf(hair.faceShapes, id))
    .join(", some ");
  const cards = [
    {
      href: "/you/hair",
      label: "Haircut",
      pick: cut && nameOf(hair.cuts, cut.haircut_id),
      note: hair.profile ? "Cuts for your hair" : "Find cuts for your hair",
    },
    {
      href: "/you/beard",
      label: "Facial hair",
      pick: beard.style?.display_name,
      note: "Find a style that suits how it grows",
    },
    {
      href: "/you/shape",
      label: "Face shape",
      pick: shapes,
      note: "Find yours with a scan",
    },
    ...(hair.profile
      ? [
          {
            href: "/you/barber",
            label: "Barber card",
            note: "What to say and show",
          },
        ]
      : []),
    {
      href: "/you/brows",
      label: "Brows and lashes",
      note: "Tips and what to skip",
    },
    { href: "/you/glasses", label: "Glasses", note: "Fit checks and style" },
    { href: "/you/teeth", label: "Teeth", note: "Whitening tips, optional" },
  ];

  return (
    <>
      <p className="muted">
        The haircut and facial hair you go with show up in{" "}
        <Link href="/you">your routine</Link>.
      </p>
      <div className="tiles">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card tile">
            {c.label}
            {"pick" in c && c.pick ? (
              <span className="tile-pick">{c.pick}</span>
            ) : (
              <span className="muted">{c.note}</span>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}

export default function LookPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <h1>Your look</h1>
        <LookContent />
      </div>
      <TabBar />
    </div>
  );
}
