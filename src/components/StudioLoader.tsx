"use client";

import dynamic from "next/dynamic";

// The studio relies on browser APIs (Remotion Player, localStorage, speechSynthesis),
// so it is rendered on the client only.
const Studio = dynamic(() => import("./Studio"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center text-zinc-400">
      <span className="font-display text-2xl">Loading studio…</span>
    </div>
  ),
});

export default function StudioLoader() {
  return <Studio />;
}
