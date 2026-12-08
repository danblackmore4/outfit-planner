// Clothing items and how they sit on the body.

export type Category = "shoes" | "bottom" | "dress" | "top" | "outerwear";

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
};

/** Only tops can be tucked, into a bottom (trousers or skirt). */
export function canTuck(category: Category): boolean {
  return category === "top";
}

/**
 * Test items for the prototype. Each image is drawn to fit the default body,
 * and its region matches the SVG's viewBox (millimetres, y flipped).
 */
export const TEST_GARMENTS: readonly Garment[] = [
  {
    id: "tshirt",
    name: "White t-shirt",
    category: "top",
    src: "/test-clothes/tshirt.svg",
    region: { x0: -0.3, x1: 0.3, y0: 0.828, y1: 1.458 },
  },
  {
    id: "jeans",
    name: "Straight jeans",
    category: "bottom",
    src: "/test-clothes/jeans.svg",
    region: { x0: -0.2, x1: 0.2, y0: 0.05, y1: 1.085 },
  },
  {
    id: "skirt",
    name: "Pleated skirt",
    category: "bottom",
    src: "/test-clothes/skirt.svg",
    region: { x0: -0.26, x1: 0.26, y0: 0.69, y1: 1.085 },
  },
  {
    id: "jacket",
    name: "Camel jacket",
    category: "outerwear",
    src: "/test-clothes/jacket.svg",
    region: { x0: -0.32, x1: 0.32, y0: 0.75, y1: 1.48 },
  },
  {
    id: "trainers",
    name: "White trainers",
    category: "shoes",
    src: "/test-clothes/trainers.svg",
    region: { x0: -0.17, x1: 0.17, y0: 0, y1: 0.115 },
  },
];

export function findGarment(id: string): Garment | undefined {
  return TEST_GARMENTS.find((g) => g.id === id);
}
