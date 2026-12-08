"use client";

import { canTuck, findGarment } from "@/lib/clothing/garments";
import type { ItemTransform, OutfitAction, PlacedItem } from "@/lib/outfit/outfit";
import { Slider } from "./body-panel";

type LayersPanelProps = {
  layers: PlacedItem[];
  selectedUid: string | null;
  dispatch: (action: OutfitAction) => void;
};

const iconButton =
  "rounded px-1.5 py-0.5 text-muted hover:bg-border/60 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent";

export function LayersPanel({ layers, selectedUid, dispatch }: LayersPanelProps) {
  // Show the top layer first, like most design tools.
  const topFirst = [...layers].reverse();
  const selected = layers.find((item) => item.uid === selectedUid);

  return (
    <section aria-labelledby="layers-heading" className="space-y-3">
      <h2 id="layers-heading" className="font-semibold">Layers</h2>
      {layers.length === 0 ? (
        <p className="text-sm text-muted">Add clothes from the wardrobe to start an outfit.</p>
      ) : (
        <ol className="space-y-1">
          {topFirst.map((item) => {
            const garment = findGarment(item.garmentId);
            if (!garment) return null;
            const index = layers.indexOf(item);
            const isSelected = item.uid === selectedUid;
            return (
              <li
                key={item.uid}
                className={`rounded-lg border px-2 py-1.5 text-sm ${
                  isSelected ? "border-accent bg-accent/5" : "border-border bg-surface"
                }`}
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "select", uid: item.uid })}
                    className={`flex-1 truncate text-left ${item.hidden ? "text-muted line-through" : ""}`}
                  >
                    {garment.name}
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    title="Bring forward"
                    aria-label={`Bring ${garment.name} forward`}
                    disabled={index === layers.length - 1}
                    onClick={() => dispatch({ type: "move", uid: item.uid, direction: "up" })}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    title="Send back"
                    aria-label={`Send ${garment.name} back`}
                    disabled={index === 0}
                    onClick={() => dispatch({ type: "move", uid: item.uid, direction: "down" })}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    title={item.hidden ? "Show" : "Hide"}
                    aria-label={`${item.hidden ? "Show" : "Hide"} ${garment.name}`}
                    onClick={() => dispatch({ type: "toggleHidden", uid: item.uid })}
                  >
                    {item.hidden ? "Show" : "Hide"}
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    title="Remove"
                    aria-label={`Remove ${garment.name}`}
                    onClick={() => dispatch({ type: "remove", uid: item.uid })}
                  >
                    ✕
                  </button>
                </div>
                {canTuck(garment.category) && (
                  <label className="mt-1 flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={item.tucked}
                      onChange={() => dispatch({ type: "toggleTucked", uid: item.uid })}
                      className="accent-accent"
                    />
                    Tucked in
                  </label>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {selected && (
        <SelectedControls
          item={selected}
          onChange={(changes) => dispatch({ type: "transform", uid: selected.uid, changes })}
          onReset={() => dispatch({ type: "resetTransform", uid: selected.uid })}
        />
      )}
    </section>
  );
}

function SelectedControls({
  item,
  onChange,
  onReset,
}: {
  item: PlacedItem;
  onChange: (changes: Partial<ItemTransform>) => void;
  onReset: () => void;
}) {
  const degrees = Math.round((item.rotation * 180) / Math.PI);
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">Selected item</span>
        <button type="button" onClick={onReset} className="text-muted hover:text-foreground">
          Reset position
        </button>
      </div>
      <p className="text-xs text-muted">Drag the item on the body to move it.</p>
      <Slider
        label="Size"
        value={item.scale}
        min={0.6}
        max={1.5}
        step={0.01}
        display={`${Math.round(item.scale * 100)}%`}
        onChange={(scale) => onChange({ scale })}
      />
      <Slider
        label="Rotation"
        value={degrees}
        min={-30}
        max={30}
        step={1}
        display={`${degrees}°`}
        onChange={(value) => onChange({ rotation: (value * Math.PI) / 180 })}
      />
    </div>
  );
}
