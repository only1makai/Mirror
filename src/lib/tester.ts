import "server-only";
import { createClient } from "@/lib/supabase/server";

// Whether the signed-in person is on the owner's list of testers (0010).
// Anything short of a clear yes means the normal limits apply, so the app also
// works on a database without that migration.
export async function isTester(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_tester");
  // PGRST202 means the function isn't there yet, which is expected.
  if (error && error.code !== "PGRST202") {
    console.error("is_tester failed:", error.message);
  }
  return !error && data === true;
}
