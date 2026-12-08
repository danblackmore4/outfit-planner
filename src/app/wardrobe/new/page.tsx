import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddItem } from "@/components/wardrobe/add-item";
import { requireAccount } from "@/lib/account/session";

export const metadata: Metadata = { title: "Add an item · Outfit Planner" };

export default function NewItemPage() {
  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-10">
      <Link href="/wardrobe" className="text-sm text-muted hover:text-foreground">
        ← Wardrobe
      </Link>
      <h1 className="mb-6 mt-2 text-3xl font-semibold tracking-tight">Add an item</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <NewItem />
      </Suspense>
    </section>
  );
}

async function NewItem() {
  const { userId } = await requireAccount("/wardrobe/new");
  return <AddItem userId={userId} />;
}
