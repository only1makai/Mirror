import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import TipDetails from "@/components/TipDetails";
import { loadTeethSwitch } from "@/lib/look/load";
import { loadTeethCards } from "@/lib/tip-cards-load";
import TeethSwitch from "./TeethSwitch";

export const dynamic = "force-dynamic";

// Off until the user asks. There is no shade to pick or aim for, and Mirror
// never looks at teeth in a photo.
async function TeethContent() {
  const teeth = await loadTeethSwitch();
  if (teeth.error) return <LoadError error={teeth.error} />;
  if (!teeth.on) {
    return (
      <div className="card">
        <p style={{ marginTop: 0 }}>
          These tips are about whitening, and they’re off unless you want them.
          Healthy teeth come in many shades, so there’s nothing here you need
          to do.
        </p>
        <TeethSwitch on={false} />
      </div>
    );
  }

  const { cards, error } = await loadTeethCards();
  return (
    <>
      <LoadError error={error} />
      {!error && (
        <>
          <p className="muted">
            Whitening changes color, not health. Mirror can’t check your teeth
            from a photo, so a dentist comes first.
          </p>
          <div className="card">
            {cards.map((c) => (
              <div key={c.id} className="routine-step">
                <h3>{c.title}</h3>
                <TipDetails card={c} />
              </div>
            ))}
          </div>
        </>
      )}
      <TeethSwitch on />
    </>
  );
}

export default function TeethPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/look" className="muted">
          ‹ Your look
        </Link>
        <h1>Teeth</h1>
        <TeethContent />
      </div>
      <TabBar />
    </div>
  );
}
