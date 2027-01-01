import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import TipDetails from "@/components/TipDetails";
import { loadCards } from "@/lib/tip-cards-load";
import { TOPICS, VERDICTS } from "@/lib/tip-cards";

export const dynamic = "force-dynamic";

async function Tips() {
  const { cards, error } = await loadCards();
  if (error) return <LoadError error={error} />;
  return (
    <>
      <p className="muted">
        The label says how good the evidence for a tip is. It’s never about you.
      </p>
      <details className="card fold">
        <summary>What the labels mean</summary>
        <div className="fold-body">
          {VERDICTS.map((v) => (
            <p key={v.value} className="muted">
              <strong>{v.label}:</strong> {v.means}
            </p>
          ))}
        </div>
      </details>
      {TOPICS.map((t) => {
        const mine = cards.filter((c) => c.topic === t.value);
        if (mine.length === 0) return null;
        return (
          <section key={t.value}>
            <h2>{t.label}</h2>
            {t.value === "eyes" && (
              <p className="muted">
                What helps depends on the cause, and a photo can’t tell them
                apart reliably. Pick the one that sounds like yours.
              </p>
            )}
            <div className="card">
              {mine.map((c) => (
                <div key={c.id} id={c.id} className="routine-step">
                  <h3>{c.title}</h3>
                  <TipDetails card={c} />
                </div>
              ))}
            </div>
          </section>
        );
      })}
      <p className="muted">
        Tips for brows and lashes, facial hair, glasses and teeth are on{" "}
        <Link href="/you">You</Link>.
      </p>
    </>
  );
}

export default function TipsPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/" className="muted">
          ‹ Today
        </Link>
        <h1>All tips</h1>
        <Tips />
      </div>
      <TabBar />
    </div>
  );
}
