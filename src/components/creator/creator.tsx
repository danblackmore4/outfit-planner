"use client";

import dynamic from "next/dynamic";
import { useReducer } from "react";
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

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 gap-4 p-4 lg:grid-cols-[260px_1fr_300px]">
      <aside className="order-2 space-y-6 lg:order-1">
        <BodyPanel
          body={state.body}
          onChange={(changes) => dispatch({ type: "setBody", changes })}
          onReset={() => dispatch({ type: "resetBody" })}
        />
      </aside>

      <div className="order-1 h-[70vh] min-h-[420px] overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-white to-stone-100 lg:order-2 lg:h-[calc(100vh-7rem)]">
        <Scene
          body={state.body}
          layers={state.layers}
          selectedUid={state.selectedUid}
          onBodyChange={(changes) => dispatch({ type: "setBody", changes })}
          onSelect={(uid) => dispatch({ type: "select", uid })}
          onTransform={(uid, changes) => dispatch({ type: "transform", uid, changes })}
        />
      </div>

      <aside className="order-3 space-y-6">
        <WardrobePanel onAdd={(garmentId) => dispatch({ type: "add", garmentId, uid: crypto.randomUUID() })} />
        <LayersPanel layers={state.layers} selectedUid={state.selectedUid} dispatch={dispatch} />
      </aside>
    </div>
  );
}
