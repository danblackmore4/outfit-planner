"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FormError, primaryButton, secondaryButton } from "@/components/account/field";
import type { ProductInfo } from "@/lib/products/read-product";
import { createClient } from "@/lib/supabase/client";
import { suggestCategory, CATEGORY_LABELS } from "@/lib/wardrobe/category";
import { parsePrice } from "@/lib/wardrobe/price";
import { CutoutEditor } from "./cutout-editor";
import { exportCutout, fullMask, openImage } from "./image-tools";
import { type ItemDetails, ItemFields, itemProblems } from "./item-fields";
import { type RemovalStatus, useBackgroundRemoval } from "./use-background-removal";

// Adding an item has three steps. A union of string literals lists them, and
// TypeScript checks every comparison against this list.
type Step = "source" | "cutout" | "details";

const EMPTY: ItemDetails = { name: "", category: "", list: "owned", brand: "", price: "", productUrl: "" };

function statusText(status: RemovalStatus): string | null {
  switch (status.state) {
    case "downloading":
      return `Getting the background remover ready (first time only)${status.percent === null ? "…" : `: ${status.percent}%`}`;
    case "thinking":
      return "Removing the background…";
    case "failed":
      return "Automatic background removal didn't work this time. Use the Erase brush instead.";
    default:
      return null;
  }
}

export function AddItem({ userId }: { userId: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("source");
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [mask, setMask] = useState<HTMLCanvasElement | null>(null);
  const [details, setDetails] = useState<ItemDetails>(EMPTY);
  const [guessed, setGuessed] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof ItemDetails, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const { status, remove } = useBackgroundRemoval();

  function updateDetails(changes: Partial<ItemDetails>) {
    if ("category" in changes) setGuessed(false);
    setDetails((current) => {
      const next = { ...current, ...changes };
      // Guess the category from the name, until the person picks one themselves.
      if ("name" in changes && (!current.category || guessed)) {
        const guess = suggestCategory(next.name);
        if (guess) {
          next.category = guess;
          setGuessed(true);
        }
      }
      return next;
    });
  }

  async function startCutout(blob: Blob, prefill: Partial<ItemDetails> = {}) {
    setError(null);
    let bitmap: ImageBitmap;
    try {
      bitmap = await openImage(blob);
    } catch {
      setError("Couldn't open that picture. Try a JPEG, PNG or WebP.");
      return;
    }
    setImage(bitmap);
    setMask(fullMask(bitmap));
    if (Object.keys(prefill).length) updateDetails(prefill);
    setStep("cutout");
    const removed = await remove(bitmap);
    if (removed) setMask(removed);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't a picture.");
      return;
    }
    await startCutout(file);
  }

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("Reading the shop's page…");
    try {
      const response = await fetch("/api/products/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: link }),
      });
      const data = (await response.json()) as { product?: ProductInfo; url?: string; error?: string };
      if (!response.ok || !data.product) throw new Error(data.error ?? "Couldn't read that page.");
      const { product } = data;
      const prefill: Partial<ItemDetails> = {
        name: product.name ?? "",
        brand: product.brand ?? "",
        price: product.priceMinor !== null && (product.currency ?? "GBP") === "GBP" ? (product.priceMinor / 100).toFixed(2) : "",
        productUrl: data.url ?? link,
        list: "wishlist",
      };
      if (!product.imageUrl) throw new Error("Found the product, but not its picture. Upload a screenshot instead.");
      setBusy("Getting the picture…");
      const image = await fetch(`/api/products/image?url=${encodeURIComponent(product.imageUrl)}`);
      if (!image.ok) {
        // Keep what we learned: the person can still upload a screenshot.
        updateDetails(prefill);
        throw new Error("Couldn't get the product picture. Upload a screenshot instead; the details are kept.");
      }
      await startCutout(await image.blob(), prefill);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that page.");
    } finally {
      setBusy(null);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problems = itemProblems(details);
    setErrors(problems);
    if (Object.keys(problems).length || !image || !mask || !details.category) return;

    setError(null);
    setBusy("Saving…");
    try {
      const cutout = await exportCutout(image, mask);
      const supabase = createClient();
      const id = crypto.randomUUID();
      const path = `${userId}/${id}.${cutout.extension}`;
      const upload = await supabase.storage
        .from("wardrobe")
        .upload(path, cutout.blob, { contentType: cutout.blob.type, upsert: false });
      if (upload.error) throw new Error("Couldn't upload the picture. Please try again.");

      const { error: insertError } = await supabase.from("wardrobe_items").insert({
        id,
        list: details.list,
        name: details.name.trim(),
        category: details.category,
        brand: details.brand.trim() || null,
        price_minor: parsePrice(details.price),
        product_url: details.productUrl.trim() || null,
        image_path: path,
        image_width: cutout.width,
        image_height: cutout.height,
      });
      if (insertError) {
        await supabase.storage.from("wardrobe").remove([path]); // Don't leave an orphaned picture.
        throw new Error("Couldn't save the item. Please try again.");
      }
      router.push(`/wardrobe?list=${details.list}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the item.");
      setBusy(null);
    }
  }

  if (step === "source") {
    return (
      <div className="space-y-8">
        <FormError message={error ?? undefined} />
        <section className="space-y-3">
          <h2 className="font-semibold">Upload a photo</h2>
          <p className="text-sm text-muted">A photo or screenshot of the item. Plain backgrounds work best.</p>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Choose a photo"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button type="button" className={`${primaryButton} sm:w-auto sm:px-6`} onClick={() => fileInput.current?.click()} disabled={!!busy}>
            Choose a photo
          </button>
        </section>
        <section className="space-y-3">
          <h2 className="font-semibold">Or paste a shop link</h2>
          <p className="text-sm text-muted">We&apos;ll fill in the name, brand, price and picture where the shop allows it.</p>
          <form onSubmit={handleLink} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              required
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://www.shop.co.uk/product/…"
              aria-label="Shop link"
              className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <button type="submit" className={`${secondaryButton} sm:w-auto sm:px-6`} disabled={!!busy}>
              {busy ?? "Get details"}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const removing = status.state === "downloading" || status.state === "thinking";
  const message = statusText(status);

  if (step === "cutout" && image && mask) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-semibold">Tidy up the cut-out</h2>
          <p className="text-sm text-muted">Erase anything that isn&apos;t the item, and restore any bits that went missing.</p>
        </div>
        {message && (
          <p role="status" className={`rounded-lg px-3 py-2 text-sm ${removing ? "bg-accent/5" : "bg-amber-50 text-amber-900"}`}>
            {message}
          </p>
        )}
        <CutoutEditor image={image} mask={mask} onChange={() => undefined} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <button type="button" className={`${secondaryButton} sm:w-auto sm:px-6`} onClick={() => setStep("source")}>
            Back
          </button>
          <button type="button" className={`${primaryButton} sm:w-auto sm:px-6`} disabled={removing} onClick={() => setStep("details")}>
            {removing ? "Please wait…" : "Next"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <h2 className="font-semibold">Details</h2>
      <FormError message={error ?? undefined} />
      <ItemFields
        values={details}
        onChange={updateDetails}
        errors={errors}
        categoryHint={guessed && details.category ? `Guessed from the name: ${CATEGORY_LABELS[details.category]}. Change it if it's wrong.` : undefined}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <button type="button" className={`${secondaryButton} sm:w-auto sm:px-6`} onClick={() => setStep("cutout")}>
          Back
        </button>
        <button type="submit" className={`${primaryButton} sm:w-auto sm:px-6`} disabled={!!busy}>
          {busy ?? "Save to wardrobe"}
        </button>
      </div>
    </form>
  );
}
