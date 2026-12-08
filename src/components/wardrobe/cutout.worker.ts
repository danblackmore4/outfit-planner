/// <reference lib="webworker" />
// Runs the background-removal model (IS-Net, Apache 2.0 licence) off the main thread.

import type * as Ort from "onnxruntime-web";
import { MODEL_SIZE, probabilitiesToAlpha, toModelInput } from "@/lib/cutout/mask";
import type { FromWorker, ToWorker } from "@/lib/cutout/protocol";

declare const self: DedicatedWorkerGlobalScope;

// The runtime is loaded as a plain file that this app serves (see scripts/copy-ort.mjs),
// not bundled: its helper threads need to load that same file by URL.
// `import type` above gives us its types without bundling it.
const RUNTIME_URL = "/ort/ort.wasm.min.mjs";
let runtime: Promise<typeof Ort> | null = null;
function loadRuntime(): Promise<typeof Ort> {
  runtime ??= (import(/* webpackIgnore: true */ /* turbopackIgnore: true */ RUNTIME_URL) as Promise<typeof Ort>).then(
    (ort) => {
      ort.env.wasm.wasmPaths = "/ort/";
      return ort;
    },
  );
  return runtime;
}

// Bump the name when the model changes, so browsers drop the old copy.
const CACHE_NAME = "cutout-model-isnet-q8-v1";
let session: Promise<Ort.InferenceSession> | null = null;

function post(message: FromWorker, transfer: Transferable[] = []) {
  self.postMessage(message, transfer);
}

/** Downloads the model once, then keeps it in the browser's cache for next time. */
async function modelBytes(url: string, id: number): Promise<ArrayBuffer> {
  const cache = "caches" in self ? await caches.open(CACHE_NAME) : null;
  const cached = await cache?.match(url);
  if (cached) return cached.arrayBuffer();

  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Model download failed (${response.status})`);
  const total = Number(response.headers.get("content-length") ?? 0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  let lastReport = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (loaded - lastReport > 1_000_000) {
      lastReport = loaded;
      post({ type: "progress", id, stage: "download", loaded, total });
    }
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  await cache?.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } })).catch(() => {
    // Not enough space to cache it: fine, it downloads again next time.
  });
  return bytes.buffer;
}

async function getSession(ort: typeof Ort, url: string, id: number): Promise<Ort.InferenceSession> {
  session ??= modelBytes(url, id).then((bytes) =>
    // WebAssembly runs everywhere. It uses several threads when the page is "cross-origin
    // isolated" (see next.config.ts), and one thread otherwise.
    ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ["wasm"] }),
  );
  try {
    return await session;
  } catch (error) {
    session = null; // Let the next attempt try again.
    throw error;
  }
}

async function segment({ id, modelUrl, pixels }: ToWorker) {
  const ort = await loadRuntime();
  const model = await getSession(ort, modelUrl, id);
  post({ type: "progress", id, stage: "thinking" });
  const input = new ort.Tensor("float32", toModelInput(new Uint8ClampedArray(pixels)), [1, 3, MODEL_SIZE, MODEL_SIZE]);
  const outputs = await model.run({ [model.inputNames[0]]: input });
  // The first output is the finished mask; the others are the model's rough drafts.
  const output = outputs[model.outputNames[0]];
  const alpha = probabilitiesToAlpha(output.data as Float32Array);
  for (const tensor of [input, ...Object.values(outputs)]) tensor.dispose();
  post({ type: "result", id, alpha: alpha.buffer as ArrayBuffer }, [alpha.buffer as ArrayBuffer]);
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  segment(event.data).catch((error: unknown) => {
    post({ type: "error", id: event.data.id, message: String(error) });
  });
};
