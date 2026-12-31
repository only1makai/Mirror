import Link from "next/link";
import TabBar from "@/components/TabBar";
import LoadError from "@/components/LoadError";
import { loadHair, nameOf } from "@/lib/hair/load";
import { PICK_COUNT, pickCuts } from "@/lib/hair/pick";
import { asksOn, isDue } from "@/lib/hair/ask";
import { dayIn, formatDay } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import HairQuestions from "./HairQuestions";
import PickCard from "./PickCard";
import PastCuts, { VerdictQuestion } from "./PastCuts";
import FaceShapeAnswer from "./FaceShapeAnswer";
import StylingTips from "./StylingTips";
import HeightNote from "./HeightNote";

export const dynamic = "force-dynamic";

async function HairContent() {
  const hair = await loadHair();
  if (hair.error) return <LoadError error={hair.error} />;
  const { profile, answers } = hair;
  const hairType = hair.hairTypes.find((h) => h.id === hair.hairTypeId);
  const tips = hairType && <StylingTips hairType={hairType} />;

  if (!profile || !answers) {
    return (
      <>
        <p className="muted" style={{ marginTop: 0 }}>
          Your hair decides what a cut can do, so it goes first.
          {hair.fromReading.length > 0 &&
            ` Your last reading filled in ${hair.fromReading.join(" and ")}. Change ${hair.fromReading.length > 1 ? "them" : "it"} if that looks wrong.`}
        </p>
        <div className="card">
          <HairQuestions
            hairTypes={hair.hairTypes}
            initial={{
              hair_type_id: hair.hairTypeId ?? undefined,
              thickness: hair.readingThickness ?? undefined,
            }}
          />
        </div>
        {tips}
      </>
    );
  }

  const today = dayIn(await userTimeZone());
  const picks = pickCuts(hair.cuts, hair.advice, answers, hair.haircuts);
  const newest = hair.haircuts[0];
  const cutName = (id: string) => nameOf(hair.cuts, id) ?? id;
  const shapes = hair.faceShapeIds
    .map((id) => nameOf(hair.faceShapes, id))
    .join(", some ");

  return (
    <>
      {isDue(newest, today) ? (
        <div className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">
            How did it turn out? {cutName(newest.haircut_id)}
          </h2>
          <VerdictQuestion key={newest.id} haircut={newest} />
        </div>
      ) : (
        newest &&
        !newest.verdict && (
          <p className="muted">
            Latest cut: {cutName(newest.haircut_id)}. Mirror asks how it went on{" "}
            {formatDay(asksOn(newest.cut_on))}.
          </p>
        )
      )}

      <h2>Cuts that work with your hair</h2>
      {picks.length < PICK_COUNT && (
        <p className="muted">
          {picks.length === 0
            ? "No cut on the list fits all your answers."
            : `Only ${picks.length} on the list ${picks.length === 1 ? "fits" : "fit"} all your answers.`}{" "}
          More styling time or fewer “never” choices opens it up.
        </p>
      )}
      {picks.map((p) => (
        <PickCard
          key={p.cut.id}
          pick={p}
          hairType={profile.hair_type_id}
          thickness={profile.thickness}
          hairTypes={hair.hairTypes}
          faceShapes={hair.faceShapes}
          keptId={
            hair.haircuts.find(
              (h) => h.haircut_id === p.cut.id && h.verdict === "keep",
            )?.id ?? null
          }
        />
      ))}

      {tips}

      <details className="card fold">
        <summary>
          <span>
            Your answers
            <span className="muted">
              {nameOf(hair.hairTypes, profile.hair_type_id)},{" "}
              {profile.thickness} · {profile.styling_minutes} minutes · Face
              shape: {shapes || "not sure"}
            </span>
          </span>
        </summary>
        <div className="fold-body">
          <FaceShapeAnswer
            faceShapes={hair.faceShapes}
            current={hair.faceShapeIds}
          />
          {/* A correction made on a pick changes these too, so start again
              from what is saved. */}
          <HairQuestions
            key={JSON.stringify(answers)}
            hairTypes={hair.hairTypes}
            initial={profile}
          />
        </div>
      </details>

      <PastCuts
        haircuts={hair.haircuts}
        cuts={hair.cuts.map(({ id, display_name }) => ({ id, display_name }))}
        today={today}
      />

      <HeightNote />
    </>
  );
}

export default function HairPage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/you" className="muted">
          ‹ You
        </Link>
        <h1>Your hair</h1>
        <HairContent />
      </div>
      <TabBar />
    </div>
  );
}
