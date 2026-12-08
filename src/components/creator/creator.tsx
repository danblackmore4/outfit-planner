"use client";

import dynamic from "next/dynamic";
import { useReducer, useState } from "react";
import { type BodySection, SECTIONS } from "@/lib/body/shape";
import { INITIAL_OUTFIT, outfitReducer } from "@/lib/outfit/outfit";
import { BodyPanel } from "./body-panel";
import { LayersPanel } from "./layers-panel";
import { WardrobePanel } from "./wardrobe-panel";

// The 3D scene needs WebGL, which only exists in the browser, so skip it during server rendering.
const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading the body…</div>,
});

export function Creator() {
  // useReducer keeps all outfit changes in one pure function (outfitReducer), which is easy to test.
  const [state, dispatch] = useReducer(outfitReducer, INITIAL_OUTFIT);
  // Which body section the pointer is over, so we can show a hint like "Waist: drag sideways".
  // useState<BodySection | null> tells TypeScript the value is either a section name or null.
  const [hovered, setHovered] = useState<BodySection | null>(null);
  const hint = SECTIONS.find((s) => s.key === hovered);

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 gap-4 p-4 lg:grid-cols-[260px_1fr_300px]">
      <aside className="order-2 space-y-6 lg:order-1">
        <BodyPanel
          body={state.body}
          onChange={(changes) => dispatch({ type: "setBody", changes })}
          onReset={() => dispatch({ type: "resetBody" })}
        />
      </aside>

      <div className="relative order-1 h-[70vh] min-h-[420px] overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-white to-stone-100 lg:order-2 lg:h-[calc(100vh-7rem)]">
        <Scene
          body={state.body}
          layers={state.layers}
          selectedUid={state.selectedUid}
          onBodyChange={(changes) => dispatch({ type: "setBody", changes })}
          onHoverSection={setHovered}
          onSelect={(uid) => dispatch({ type: "select", uid })}
          onTransform={(uid, changes) => dispatch({ type: "transform", uid, changes })}
        />
        {hint && (
          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-sm shadow">
            <span className="font-medium">{hint.label}</span>
            <span className="text-muted"> · {hint.hint}</span>
          </div>
        )}
      </div>

      <aside className="order-3 space-y-6">
        <WardrobePanel onAdd={(garmentId) => dispatch({ type: "add", garmentId, uid: crypto.randomUUID() })} />
        <LayersPanel layers={state.layers} selectedUid={state.selectedUid} dispatch={dispatch} />
      </aside>
    </div>
  );
}
