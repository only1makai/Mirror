import { createClient } from "@/lib/supabase/server";
import TabBar from "@/components/TabBar";
import ResetFaceHistoryButton from "./ResetFaceHistoryButton";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="app-shell">
      <div className="container">
        <h1>Account</h1>
        <p className="muted">{user?.email}</p>
        <form action="/auth/signout" method="post">
          <button className="btn secondary" type="submit">
            Sign out
          </button>
        </form>

        <h2>Danger zone</h2>
        <div className="card">
          <p className="muted" style={{ marginBottom: 14 }}>
            Permanently delete every capture session, photo and face shape scan
            on this account. This does not affect your skin log, product stack,
            haircuts, goal, saved spots or your answers on the look cards.
          </p>
          <ResetFaceHistoryButton />
        </div>
      </div>
      <TabBar />
    </div>
  );
}
