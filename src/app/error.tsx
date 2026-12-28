"use client";

import { useEffect } from "react";
import TabBar from "@/components/TabBar";

// Catches what a page didn't handle itself. Next's own screen has no way back
// into the app, which strands someone who opened Mirror from their home screen.
export default function ErrorPage({ error }: { error: Error }) {
  useEffect(() => console.error(error), [error]);

  return (
    <div className="app-shell">
      <div className="container">
        <h1>That didn’t load</h1>
        <p className="muted">
          Something went wrong on this page. Everything you already saved is
          still there.
        </p>
        <button className="btn" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
      <TabBar />
    </div>
  );
}
