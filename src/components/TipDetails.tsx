import { formatDate } from "@/lib/day";
import { verdictLabel, type TipCard } from "@/lib/tip-cards";

// The body of a tip. What to watch for, the source and the date it was checked
// are always in view, wherever a tip shows. The rest is one tap away.
export default function TipDetails({ card }: { card: TipCard }) {
  const link = (href: string, text: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {text}
    </a>
  );
  return (
    <>
      <p>{card.tip}</p>
      <p className="muted">
        <strong>Watch for:</strong> {card.risk}
      </p>
      <p className="muted">
        {link(card.source_url, card.basis)}{" "}
        <span className="tip-date">
          Checked {formatDate(card.checked_on)}
        </span>
      </p>
      <details className="routine-more tip-more">
        <summary className="muted">
          {verdictLabel(card)}. See why
        </summary>
        <p className="muted">
          <strong>What it does:</strong> {card.claim}
        </p>
        <p className="muted">
          <strong>The evidence:</strong> {card.evidence}
          {card.evidence_url && (
            <> {link(card.evidence_url, "Second source")}</>
          )}
          {card.third_url && <> {link(card.third_url, "Third source")}</>}
        </p>
        <p className="muted">
          <strong>How long:</strong> {card.timing}
        </p>
      </details>
    </>
  );
}
