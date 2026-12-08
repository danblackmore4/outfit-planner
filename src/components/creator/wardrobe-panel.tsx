/** The wardrobe. Adding real clothes from a link or a photo comes in phase 3. */
export function WardrobePanel() {
  return (
    <section aria-labelledby="wardrobe-heading" className="space-y-3">
      <h2 id="wardrobe-heading" className="font-semibold">Wardrobe</h2>
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted">
        Your clothes will appear here. Adding them from a link or a photo is coming next.
      </p>
    </section>
  );
}
