import Link from "next/link";
import { formatShortDay } from "@/lib/day";
import type { Pair } from "@/lib/working";
import type { DatedPhoto } from "@/lib/working-load";

// Two front photos with their dates. The other angles and the slider are one
// tap away on Progress, opened on the same two sessions.
export default function PhotoPair({
  pair,
  caption,
}: {
  pair: Pair<DatedPhoto>;
  caption?: (day: string) => string;
}) {
  return (
    <>
      <div className="side-by-side">
        {[pair.before, pair.after].map((p) => (
          <figure key={p.id} className="dated-photo">
            <div className="frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Front, ${formatShortDay(p.day)}`} />
            </div>
            <figcaption>
              {formatShortDay(p.day)}
              {caption && <span className="muted tick-note">{caption(p.day)}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
      <Link
        href={`/compare?a=${pair.before.id}&b=${pair.after.id}`}
        className="inline-link"
      >
        Compare every angle
      </Link>
    </>
  );
}
