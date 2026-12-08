"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/(account)/actions";
import type { Category } from "@/lib/clothing/garments";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/wardrobe/category";
import { parsePrice } from "@/lib/wardrobe/price";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function updateItem(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const values = {
    name: text(formData, "name"),
    category: text(formData, "category"),
    list: text(formData, "list"),
    brand: text(formData, "brand"),
    price: text(formData, "price"),
    productUrl: text(formData, "productUrl"),
  };

  const fieldErrors: FormState["fieldErrors"] = {};
  if (!values.name || values.name.length > 100) fieldErrors.name = "Give it a name (up to 100 characters).";
  // `includes` needs the same type, so we tell TypeScript this string might be a Category.
  if (!CATEGORIES.includes(values.category as Category)) fieldErrors.category = "Choose a category.";
  if (values.list !== "owned" && values.list !== "wishlist") fieldErrors.list = "Choose a list.";
  const priceMinor = values.price ? parsePrice(values.price) : null;
  if (values.price && priceMinor === null) fieldErrors.price = "Enter a price like 29.99.";
  if (values.productUrl && !/^https?:\/\/\S+\.\S+/.test(values.productUrl)) fieldErrors.productUrl = "Enter a full link starting with https://.";
  if (Object.values(fieldErrors).some(Boolean)) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase
    .from("wardrobe_items")
    .update({
      name: values.name,
      category: values.category as Category,
      list: values.list as "owned" | "wishlist",
      brand: values.brand || null,
      price_minor: priceMinor,
      product_url: values.productUrl || null,
    })
    .eq("id", id);
  if (error) return { error: "Couldn't save your changes. Please try again.", values };

  revalidatePath("/wardrobe");
  redirect(`/wardrobe?list=${values.list}`);
}

export async function deleteItem(formData: FormData): Promise<void> {
  const id = text(formData, "id");
  const supabase = await createClient();
  // Privacy rules mean this only finds (and deletes) the person's own item.
  const { data } = await supabase.from("wardrobe_items").delete().eq("id", id).select("image_path, list").maybeSingle();
  if (data) await supabase.storage.from("wardrobe").remove([data.image_path]);
  revalidatePath("/wardrobe");
  redirect(`/wardrobe?list=${data?.list ?? "owned"}`);
}
