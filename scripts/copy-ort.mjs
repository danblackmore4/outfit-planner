// Copies the ONNX Runtime WebAssembly files into public/ort so the app serves
// them itself (no third-party CDN). Runs before `dev` and `build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("onnxruntime-web"));
const out = join(process.cwd(), "public", "ort");
mkdirSync(out, { recursive: true });
for (const file of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  copyFileSync(join(dist, file), join(out, file));
}
console.log("Copied ONNX Runtime files to public/ort");
