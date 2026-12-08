import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAccount } from "@/lib/account/session";
import type { WardrobeList } from "@/lib/supabase/database.types";
import { countWardrobe, listWardrobe } from "@/lib/wardrobe/items";
import { formatPrice } from "@/lib/wardrobe/price";

export const metadata: Metadata = { title: "Wardrobe · Outfit Planner" };

const TABS: { list: WardrobeList; label: string; empty: string }[] = [
  { list: "owned", label: "Owned", empty: "Add the clothes you already have, from a photo or a shop link." },
  { list: "wishlist", label: "Wishlist", empty: "Save things you'd like to buy, to try them in outfits first." },
];

export default function WardrobePage({ searchParams }: PageProps<"/wardrobe">) {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10">
      <Suspense fallback={<p className="text-muted">Loading your wardrobe…</p>}>
        <Wardrobe searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Wardrobe({ searchParams }: Pick<PageProps<"/wardrobe">, "searchParams">) {
  const { list: raw } = await searchParams;
  const list: WardrobeList = raw === "wishlist" ? "wishlist" : "owned";
  await requireAccount(`/wardrobe?list=${list}`);
  const [items, counts] = await Promise.all([listWardrobe(list), countWardrobe()]);
  const tab = TABS.find((t) => t.list === list) ?? TABS[0];

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Wardrobe</h1>
        {/* A plain link (full page load), so the add page gets its own headers that speed up background removal. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load is the point here */}
        <a href="/wardrobe/new" className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground">
          Add item
        </a>
      </div>

      <nav aria-label="Lists" className="mt-6 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.list}
            href={`/wardrobe?list=${t.list}`}
            aria-current={t.list === list ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-4 py-2 text-sm text-muted aria-[current=page]:border-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground"
          >
            {t.label} <span className="tabular-nums">({counts[t.list]})</span>
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-muted">{tab.empty}</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full page load, as above */}
          <a href="/wardrobe/new" className="mt-4 inline-block font-medium text-accent">
            Add your first item
          </a>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/wardrobe/${item.id}`} className="group block">
                <div className="aspect-[3/4] overflow-hidden rounded-xl border border-border bg-white p-3 transition-colors group-hover:border-accent">
                  {item.imageUrl && (
                    // A plain <img>: these are private, short-lived links that Next's image optimiser can't cache.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.imageUrl} alt={item.name} className="size-full object-contain" loading="lazy" />
                  )}
                </div>
                <p className="mt-2 truncate text-sm font-medium">{item.name}</p>
                <p className="truncate text-xs text-muted">
                  {[item.brand, item.price_minor !== null ? formatPrice(item.price_minor, item.currency) : null]
                    .filter(Boolean)
                    .join(" · ") || " "}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
