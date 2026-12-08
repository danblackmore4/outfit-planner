// Messages between the page and the background-removal worker.
// A worker runs on its own thread, so the page stays responsive while the model works.

export type ToWorker = { type: "segment"; id: number; modelUrl: string; pixels: ArrayBuffer };

export type FromWorker =
  | { type: "progress"; id: number; stage: "download"; loaded: number; total: number }
  | { type: "progress"; id: number; stage: "thinking" }
  | { type: "result"; id: number; alpha: ArrayBuffer }
  | { type: "error"; id: number; message: string };

/**
 * The model file: IS-Net general use (Apache 2.0), shrunk to 8-bit weights.
 * The app serves it itself; see public/models/cutout/README.md.
 * NEXT_PUBLIC_CUTOUT_MODEL_URL can point to another copy, such as a CDN.
 */
export const CUTOUT_MODEL_URL = process.env.NEXT_PUBLIC_CUTOUT_MODEL_URL ?? "/models/cutout/isnet-general-use-q8.onnx";
