import "server-only";
import type { Database, WardrobeList } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Row = Database["public"]["Tables"]["wardrobe_items"]["Row"];

/** A wardrobe item ready to show: the database row plus a temporary link to its picture. */
export type WardrobeItem = Row & { imageUrl: string | null };

/** Pictures are private; signed links let the browser show them for an hour. */
async function withImageUrls(rows: Row[]): Promise<WardrobeItem[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase.storage.from("wardrobe").createSignedUrls(
    rows.map((r) => r.image_path),
    60 * 60,
  );
  const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map((row) => ({ ...row, imageUrl: urls.get(row.image_path) ?? null }));
}

/** The signed-in person's items on one list, newest first. Privacy rules limit it to their own. */
export async function listWardrobe(list: WardrobeList): Promise<WardrobeItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wardrobe_items")
    .select("*")
    .eq("list", list)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Couldn't load the wardrobe: ${error.message}`);
  return withImageUrls(data);
}

export async function countWardrobe(): Promise<Record<WardrobeList, number>> {
  const supabase = await createClient();
  const [owned, wishlist] = await Promise.all(
    (["owned", "wishlist"] as const).map((list) =>
      supabase.from("wardrobe_items").select("id", { count: "exact", head: true }).eq("list", list),
    ),
  );
  return { owned: owned.count ?? 0, wishlist: wishlist.count ?? 0 };
}

export async function getWardrobeItem(id: string): Promise<WardrobeItem | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("wardrobe_items").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return (await withImageUrls([data]))[0];
}
