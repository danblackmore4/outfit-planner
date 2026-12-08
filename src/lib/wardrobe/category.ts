import type { Category } from "@/lib/clothing/garments";

export const CATEGORY_LABELS: Record<Category, string> = {
  top: "Top",
  bottom: "Trousers, jeans or skirt",
  dress: "Dress or jumpsuit",
  outerwear: "Coat or jacket",
  shoes: "Shoes",
  accessory: "Accessory",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];

// Words that point to a category. Checked in this order, so "shirt dress" is a
// dress and "jacket" beats "denim". Each word must match as a whole word (or plural).
const KEYWORDS: readonly [Category, readonly string[]][] = [
  ["dress", ["dress", "jumpsuit", "playsuit", "romper", "gown", "kaftan"]],
  ["outerwear", ["coat", "jacket", "blazer", "parka", "puffer", "gilet", "trench", "anorak", "raincoat", "shacket", "overcoat"]],
  ["shoes", ["shoe", "trainer", "sneaker", "boot", "heel", "sandal", "loafer", "flat", "mule", "slipper", "pump", "clog", "espadrille", "slingback"]],
  ["bottom", ["jean", "trouser", "pant", "short", "skirt", "legging", "jogger", "chino", "cargo", "culotte", "skort", "flare"]],
  ["accessory", ["bag", "handbag", "tote", "clutch", "backpack", "hat", "cap", "beanie", "scarf", "belt", "necklace", "earring", "bracelet", "ring", "sunglasses", "watch", "glove", "sock", "tights"]],
  ["top", ["top", "shirt", "t-shirt", "tee", "blouse", "jumper", "sweater", "cardigan", "hoodie", "sweatshirt", "vest", "cami", "camisole", "bodysuit", "polo", "tank", "crop", "knit", "bralette", "corset"]],
];

/** A best guess at the category from a product name, for the person to confirm. */
export function suggestCategory(text: string): Category | null {
  const words = text.toLowerCase().replace(/[^a-z\s-]/g, " ");
  for (const [category, keywords] of KEYWORDS) {
    for (const keyword of keywords) {
      if (new RegExp(`(^|[\\s-])${keyword}(e?s)?($|[\\s-])`).test(words)) return category;
    }
  }
  return null;
}
