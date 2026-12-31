import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import LookTips from "@/components/LookTips";
import { loadHair } from "@/lib/hair/load";
import { loadLookProfile, loadTips } from "@/lib/look/load";
import ProblemQuestion from "./ProblemQuestion";

export const dynamic = "force-dynamic";

async function GlassesContent() {
  const [{ tips, error }, look, hair] = await Promise.all([
    loadTips(["glasses"]),
    loadLookProfile(),
    loadHair(),
  ]);
  const failed = error ?? look.error ?? hair.error;
  if (failed) return <LoadError error={failed} />;

  const problems = look.profile?.glasses_problems ?? [];
  const fixes = tips.filter(
    (t) => t.glasses_problem && problems.includes(t.glasses_problem),
  );
  const general = tips.filter((t) => !t.glasses_problem && !t.face_shape_id);
  const checks = general.filter((t) => t.id !== "glasses_yours" && t.kind === "tip");
  const doctor = general.filter((t) => t.kind === "doctor");
  const style = [
    ...tips.filter(
      (t) => t.face_shape_id && hair.faceShapeIds.includes(t.face_shape_id),
    ),
    ...general.filter((t) => t.id === "glasses_yours"),
  ];

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>
        Fit comes first. A photo has no scale, so Mirror can’t size a frame for
        you. Check these in a real mirror with the frame on.
      </p>
      <ProblemQuestion current={problems} />

      {fixes.length > 0 && (
        <>
          <h2>For the pair you have</h2>
          <LookTips tips={fixes} />
        </>
      )}

      <h2>Before you buy</h2>
      <LookTips tips={checks} />

      <h2>Then style</h2>
      <LookTips tips={style} />

      <h2>When it isn’t the frame</h2>
      <LookTips tips={doctor} />
    </>
  );
}

export default function GlassesPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/look" className="muted">
          ‹ Your look
        </Link>
        <h1>Glasses</h1>
        <GlassesContent />
      </div>
      <TabBar />
    </div>
  );
}
