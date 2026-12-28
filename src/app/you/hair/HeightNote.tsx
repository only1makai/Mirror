import LoadError from "@/components/LoadError";
import { loadLookProfile, loadTips } from "@/lib/look/load";
import HeightQuestion from "./HeightQuestion";

// The least certain advice on the page, so it comes last, is folded away and
// never changes the picks.
export default async function HeightNote() {
  const [{ tips, error }, look] = await Promise.all([
    loadTips(["height"]),
    loadLookProfile(),
  ]);
  const failed = error ?? look.error;
  if (failed) return <LoadError error={failed} />;

  const height = look.profile?.height ?? null;
  const note = tips.find((t) => t.height && t.height === height);

  return (
    <details className="card fold">
      <summary>
        <span>
          A note for your height
          <span className="muted">Optional, and only style opinion</span>
        </span>
      </summary>
      <div className="fold-body">
        <HeightQuestion current={height} />
        {note && (
          <div className="routine-step">
            <h3>{note.title}</h3>
            <p>{note.body}</p>
            <a
              className="muted"
              href={note.source_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {note.basis}
            </a>
          </div>
        )}
        {height && !note && (
          <p className="muted">No note for you. Go by your hair.</p>
        )}
      </div>
    </details>
  );
}
