import TabBar from "@/components/TabBar";

export default function NotFound() {
  return (
    <div className="app-shell">
      <div className="container">
        <h1>Nothing here</h1>
        <p className="muted">
          This page doesn’t exist, or it was deleted. The tabs still work.
        </p>
      </div>
      <TabBar />
    </div>
  );
}
