"use client";

import { useEffect, useRef, useState } from "react";

// The touch-up brush. The cut-out is the photo shown through a "mask": white
// where the item is, transparent where the background was removed. Erase
// paints the mask away; Restore paints it back.

type Mode = "erase" | "restore";

type CutoutEditorProps = {
  image: ImageBitmap;
  /** The mask as a canvas the same size as the image. The editor paints on it directly. */
  mask: HTMLCanvasElement;
  /** Called after every stroke, so the parent knows the mask changed. */
  onChange: () => void;
};

const MAX_UNDO = 20;

function drawPreview(canvas: HTMLCanvasElement, image: ImageBitmap, mask: HTMLCanvasElement, layer: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const layerCtx = layer.getContext("2d");
  if (!ctx || !layerCtx) return;
  // The kept part: the photo, cut to the mask.
  layerCtx.globalCompositeOperation = "source-over";
  layerCtx.clearRect(0, 0, layer.width, layer.height);
  layerCtx.drawImage(image, 0, 0);
  layerCtx.globalCompositeOperation = "destination-in";
  layerCtx.drawImage(mask, 0, 0);
  // A faint copy of the whole photo underneath shows what Restore can bring back.
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 0.18;
  ctx.drawImage(image, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(layer, 0, 0);
}

function paint(mask: HTMLCanvasElement, mode: Mode, from: [number, number], to: [number, number], radius: number) {
  const ctx = mask.getContext("2d");
  if (!ctx) return;
  ctx.globalCompositeOperation = mode === "erase" ? "destination-out" : "source-over";
  ctx.strokeStyle = "#fff";
  ctx.fillStyle = "#fff";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
}

export function CutoutEditor({ image, mask, onChange }: CutoutEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLCanvasElement | null>(null);
  const last = useRef<[number, number] | null>(null);
  const undo = useRef<ImageData[]>([]);
  const [mode, setMode] = useState<Mode>("erase");
  const [size, setSize] = useState(24);
  const [undoCount, setUndoCount] = useState(0);
  const [cursor, setCursor] = useState<{ x: number; y: number; r: number } | null>(null);

  function redraw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!layerRef.current) {
      layerRef.current = document.createElement("canvas");
      layerRef.current.width = image.width;
      layerRef.current.height = image.height;
    }
    drawPreview(canvas, image, mask, layerRef.current);
  }

  // Draw once the canvas exists, and again whenever a new image or mask arrives.
  useEffect(redraw, [image, mask]);

  /** Converts a pointer position on screen to a pixel on the image. */
  function toImage(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const rect = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - rect.left) / rect.width) * image.width, ((e.clientY - rect.top) / rect.height) * image.height];
  }

  /** The brush size is in screen pixels, so it feels the same however big the photo is. */
  function brushRadius(e: React.PointerEvent<HTMLCanvasElement>): number {
    const rect = e.currentTarget.getBoundingClientRect();
    return (size / 2) * (image.width / rect.width);
  }

  function handleDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = mask.getContext("2d");
    if (ctx) {
      undo.current = [...undo.current.slice(-(MAX_UNDO - 1)), ctx.getImageData(0, 0, mask.width, mask.height)];
      setUndoCount(undo.current.length);
    }
    const point = toImage(e);
    last.current = point;
    paint(mask, mode, point, point, brushRadius(e));
    redraw();
  }

  function handleMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    setCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top, r: size / 2 });
    if (!last.current) return;
    const point = toImage(e);
    paint(mask, mode, last.current, point, brushRadius(e));
    last.current = point;
    redraw();
  }

  function handleUp() {
    if (last.current) onChange();
    last.current = null;
  }

  function handleUndo() {
    const previous = undo.current.pop();
    setUndoCount(undo.current.length);
    if (!previous) return;
    mask.getContext("2d")?.putImageData(previous, 0, 0);
    redraw();
    onChange();
  }

  const toggle = "rounded-full px-3 py-1 text-sm aria-pressed:bg-foreground aria-pressed:text-background";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border border-border p-0.5" role="group" aria-label="Brush">
          <button type="button" aria-pressed={mode === "erase"} onClick={() => setMode("erase")} className={toggle}>
            Erase
          </button>
          <button type="button" aria-pressed={mode === "restore"} onClick={() => setMode("restore")} className={toggle}>
            Restore
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Size
          <input
            type="range"
            min={6}
            max={80}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-28 accent-accent"
          />
        </label>
        <button
          type="button"
          onClick={handleUndo}
          disabled={undoCount === 0}
          className="rounded-full border border-border px-3 py-1 text-sm disabled:opacity-40"
        >
          Undo
        </button>
      </div>
      {/* Sized so the whole photo fits on screen without stretching, which keeps brush positions exact. */}
      <div
        className="checkerboard relative mx-auto overflow-hidden rounded-xl border border-border"
        style={{ width: `min(100%, calc(60vh * ${image.width / image.height}))` }}
      >
        <canvas
          ref={canvasRef}
          width={image.width}
          height={image.height}
          aria-label="Cut-out preview. Drag to erase or restore parts of the picture."
          className="block h-auto w-full touch-none"
          style={{ cursor: "none" }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onPointerLeave={() => setCursor(null)}
        />
        {cursor && (
          <span
            aria-hidden
            className="pointer-events-none absolute rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
            style={{ left: cursor.x - cursor.r, top: cursor.y - cursor.r, width: cursor.r * 2, height: cursor.r * 2 }}
          />
        )}
      </div>
    </div>
  );
}
