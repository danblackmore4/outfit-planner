import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // "Cross-origin isolation" on the add-item page lets background removal use
        // several CPU threads. `credentialless` still allows pictures from other sites.
        source: "/wardrobe/new",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
        ],
      },
      {
        // Workers started by that page must say the same, or the browser blocks them.
        // On ordinary scripts this header does nothing.
        source: "/:dir(_next/static|ort)/:file*",
        headers: [{ key: "Cross-Origin-Embedder-Policy", value: "credentialless" }],
      },
      {
        // The model never changes under the same name, so browsers can keep it.
        source: "/models/cutout/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
