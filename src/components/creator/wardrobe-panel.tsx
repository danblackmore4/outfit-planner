"use client";

import { TEST_GARMENTS } from "@/lib/clothing/garments";

export function WardrobePanel({ onAdd }: { onAdd: (garmentId: string) => void }) {
  return (
    <section aria-labelledby="wardrobe-heading" className="space-y-3">
      <h2 id="wardrobe-heading" className="font-semibold">Test wardrobe</h2>
      <ul className="grid grid-cols-3 gap-2 lg:grid-cols-2">
        {TEST_GARMENTS.map((garment) => (
          <li key={garment.id}>
            <button
              type="button"
              onClick={() => onAdd(garment.id)}
              className="flex w-full flex-col items-center gap-1 rounded-lg border border-border bg-surface p-2 text-xs transition-colors hover:border-accent"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small local SVG previews */}
              <img src={garment.src} alt="" className="h-14 w-full object-contain" />
              <span>{garment.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
