import type { LookTip } from "@/lib/look/load";

// What the user should take from a tip before reading it. Plain tips need no
// label; their source line already says how solid they are.
const KIND_LABEL: Record<LookTip["kind"], string | null> = {
  tip: null,
  skip: "Skip this",
  myth: "Myth",
  doctor: "Ask a doctor",
};

export default function LookTips({ tips }: { tips: LookTip[] }) {
  return (
    <div className="card">
      {tips.map((t) => (
        <div key={t.id} className="routine-step">
          {KIND_LABEL[t.kind] && (
            <div className="tip-kind">{KIND_LABEL[t.kind]}</div>
          )}
          <h3>{t.title}</h3>
          <p>{t.body}</p>
          {t.eye_warning && (
            <p className="eye-warning">
              <strong>Your eyes:</strong> {t.eye_warning}
            </p>
          )}
          <a
            className="muted"
            href={t.source_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.basis}
          </a>
        </div>
      ))}
    </div>
  );
}
