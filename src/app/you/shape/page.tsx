import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { dayIn } from "@/lib/day";
import { userTimeZone } from "@/lib/time-zone";
import LoadError from "@/components/LoadError";
import TabBar from "@/components/TabBar";
import type { Option } from "@/lib/hair/load";
import FaceScan, { type EarlierScan } from "./FaceScan";

export const dynamic = "force-dynamic";

async function ShapeContent() {
  const supabase = await createClient();
  const today = dayIn(await userTimeZone());
  const [shapes, earlier] = await Promise.all([
    supabase.from("reference_face_shapes").select("id, display_name").order("id"),
    // Today's is left out, because scanning again today replaces it.
    supabase
      .from("face_shape_scans")
      .select("scanned_on, face_shape_primary_id, face_shape_secondary_id, source")
      .lt("scanned_on", today)
      .order("scanned_on", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const error = shapes.error ?? earlier.error;
  if (error) return <LoadError error={error} />;
  return (
    <FaceScan
      shapes={shapes.data as Option[]}
      earlier={earlier.data as EarlierScan | null}
    />
  );
}

export default function ShapePage() {
  return (
    <div className="app-shell">
      <div className="container">
        <Link href="/look" className="muted">
          ‹ Your look
        </Link>
        <h1>Your face shape</h1>
        <ShapeContent />
      </div>
      <TabBar />
    </div>
  );
}
