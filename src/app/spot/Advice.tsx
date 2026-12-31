import { formatShortDay } from "@/lib/day";
import { VERDICT_LABEL, type SpotAdvice } from "@/lib/spot";

const link = { target: "_blank", rel: "noopener noreferrer" };

// One tip. What can go wrong and whose advice it is are always in view; the
// evidence is one tap away, so tonight's step stays short.
export default function Advice({ row }: { row: SpotAdvice }) {
  return (
    <div className="routine-step">
      <div className="tip-kind">{VERDICT_LABEL[row.verdict]}</div>
      <h3>{row.title}</h3>
      <p>{row.body}</p>
      {row.how_long && (
        <p>
          <strong>How long:</strong> {row.how_long}
        </p>
      )}
      <p className="muted">
        <strong>Watch for:</strong> {row.risk}
      </p>
      <a className="muted" href={row.source_url} {...link}>
        {row.basis}
      </a>
      <details className="spot-more">
        <summary className="muted">How sure is this?</summary>
        <p className="muted">
          {row.evidence} Checked{" "}
          {formatShortDay(row.checked_on)}, {row.checked_on.slice(0, 4)}.{" "}
          {row.evidence_url && (
            <a href={row.evidence_url} {...link}>
              Second source
            </a>
          )}
        </p>
      </details>
    </div>
  );
}
