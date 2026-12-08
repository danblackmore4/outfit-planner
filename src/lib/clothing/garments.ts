// Clothing items and how they sit on the body.

export type Category = "top" | "bottom" | "dress" | "outerwear" | "shoes" | "accessory";

/** Where an image sits on the default body, in metres (y = 0 is the floor). */
export type Region = { x0: number; x1: number; y0: number; y1: number };

export type Garment = {
  id: string;
  name: string;
  category: Category;
  /** URL of a transparent image of the item, front view. */
  src: string;
  region: Region;
};

/** Default stacking position by category: higher numbers sit on top. */
export const CATEGORY_RANK: Record<Category, number> = {
  shoes: 10,
  bottom: 20,
  dress: 25,
  top: 30,
  outerwear: 40,
  accessory: 50,
};

/** Only tops can be tucked, into a bottom (trousers or skirt). */
export function canTuck(category: Category): boolean {
  return category === "top";
}
