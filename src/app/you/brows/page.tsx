import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import LookTips from "@/components/LookTips";
import { loadTips } from "@/lib/look/load";

export const dynamic = "force-dynamic";

// Asks nothing: the advice is the same for everyone, and there is no brow
// shape or lash length to aim for.
async function BrowsContent() {
  const { tips, error } = await loadTips(["brows", "lashes"]);
  if (error) return <LoadError error={error} />;
  return (
    <>
      <h2>Brows</h2>
      <p className="muted">
        The shape to keep is the one you have. Tidy it, don’t redraw it.
      </p>
      <LookTips tips={tips.filter((t) => t.card === "brows")} />

      <h2>Lashes</h2>
      <p className="muted">
        Care and safety only. Most things that promise growth sit right next to
        your eye.
      </p>
      <LookTips tips={tips.filter((t) => t.card === "lashes")} />
    </>
  );
}

export default function BrowsPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/look" className="muted">
          ‹ Your look
        </Link>
        <h1>Brows and lashes</h1>
        <BrowsContent />
      </div>
      <TabBar />
    </div>
  );
}
