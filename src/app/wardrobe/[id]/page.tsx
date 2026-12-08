import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteItem } from "@/app/wardrobe/actions";
import { EditItemForm } from "@/components/wardrobe/edit-item-form";
import { requireAccount } from "@/lib/account/session";
import { getWardrobeItem } from "@/lib/wardrobe/items";

export const metadata: Metadata = { title: "Item · Outfit Planner" };

export default function ItemPage({ params }: PageProps<"/wardrobe/[id]">) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-10">
      <Link href="/wardrobe" className="text-sm text-muted hover:text-foreground">
        ← Wardrobe
      </Link>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Item params={params} />
      </Suspense>
    </section>
  );
}

async function Item({ params }: Pick<PageProps<"/wardrobe/[id]">, "params">) {
  const { id } = await params;
  await requireAccount(`/wardrobe/${id}`);
  const item = await getWardrobeItem(id);
  if (!item) notFound();

  return (
    <div className="mt-4 grid gap-8 md:grid-cols-2">
      <div className="checkerboard grid aspect-[3/4] place-items-center overflow-hidden rounded-2xl border border-border p-4">
        {item.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.name} className="max-h-full max-w-full object-contain" />
        )}
      </div>
      <div>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{item.name}</h1>
        <EditItemForm
          id={item.id}
          initial={{
            name: item.name,
            category: item.category,
            list: item.list,
            brand: item.brand ?? "",
            price: item.price_minor !== null ? (item.price_minor / 100).toFixed(2) : "",
            productUrl: item.product_url ?? "",
          }}
        />
        <form action={deleteItem} className="mt-6 border-t border-border pt-4">
          <input type="hidden" name="id" value={item.id} />
          <button type="submit" className="text-sm font-medium text-red-700 hover:underline">
            Remove from wardrobe
          </button>
        </form>
        {item.product_url && (
          <a href={item.product_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 block text-sm text-accent">
            Open the shop page ↗
          </a>
        )}
      </div>
    </div>
  );
}
