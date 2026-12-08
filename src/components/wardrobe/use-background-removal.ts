"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CUTOUT_MODEL_URL, type FromWorker } from "@/lib/cutout/protocol";
import { maskFromAlpha, modelPixels } from "./image-tools";

export type RemovalStatus =
  | { state: "idle" }
  | { state: "downloading"; percent: number | null }
  | { state: "thinking" }
  | { state: "done" }
  | { state: "failed"; message: string };

/** Runs background removal in a worker and reports progress for the UI. */
export function useBackgroundRemoval() {
  const worker = useRef<Worker | null>(null);
  const nextId = useRef(1);
  const [status, setStatus] = useState<RemovalStatus>({ state: "idle" });

  useEffect(() => () => worker.current?.terminate(), []);

  const remove = useCallback((image: ImageBitmap): Promise<HTMLCanvasElement | null> => {
    // `new URL(..., import.meta.url)` lets the bundler find and package the worker file.
    worker.current ??= new Worker(new URL("./cutout.worker.ts", import.meta.url), { type: "module" });
    const id = nextId.current++;
    setStatus({ state: "thinking" });

    return new Promise((resolve) => {
      const handle = (event: MessageEvent<FromWorker>) => {
        const message = event.data;
        if (message.id !== id) return;
        if (message.type === "progress") {
          setStatus(
            message.stage === "download"
              ? { state: "downloading", percent: message.total ? Math.round((message.loaded / message.total) * 100) : null }
              : { state: "thinking" },
          );
          return;
        }
        worker.current?.removeEventListener("message", handle);
        if (message.type === "result") {
          setStatus({ state: "done" });
          resolve(maskFromAlpha(new Uint8ClampedArray(message.alpha), image));
        } else {
          console.error("Background removal:", message.message);
          setStatus({ state: "failed", message: message.message });
          resolve(null);
        }
      };
      worker.current?.addEventListener("message", handle);
      const pixels = modelPixels(image);
      worker.current?.postMessage({ type: "segment", id, modelUrl: CUTOUT_MODEL_URL, pixels }, [pixels]);
    });
  }, []);

  return { status, remove };
}
