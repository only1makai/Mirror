import TabBar from "@/components/TabBar";

// Shown the moment a tab is tapped, while its data loads, so the tap always
// gets an answer. Keeps the tab bar in place instead of blanking the screen.
export default function PageLoading({ title }: { title: string }) {
  return (
    <div className="app-shell">
      <div className="container">
        <h1>{title}</h1>
        <p className="muted" role="status">
          Loading…
        </p>
      </div>
      <TabBar />
    </div>
  );
}
