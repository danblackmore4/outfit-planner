import { describe, expect, it } from "vitest";
import { suggestCategory } from "./category";
import { formatPrice, parsePrice } from "./price";

describe("category suggestions", () => {
  it.each([
    ["Straight leg jeans in mid blue", "bottom"],
    ["Oversized wool coat", "outerwear"],
    ["Shirt dress with belt", "dress"],
    ["Chunky leather ankle boots", "shoes"],
    ["Ribbed cropped T-shirt", "top"],
    ["Mini shoulder bag", "accessory"],
    ["Pleated midi skirt", "bottom"],
    ["Denim jacket", "outerwear"],
  ])("%s → %s", (name, category) => {
    expect(suggestCategory(name)).toBe(category);
  });

  it("doesn't match parts of words", () => {
    expect(suggestCategory("Bootcut")).toBeNull(); // not "boot"
    expect(suggestCategory("Something new")).toBeNull();
  });
});

describe("prices", () => {
  it("read common formats as pence", () => {
    expect(parsePrice("£29.99")).toBe(2999);
    expect(parsePrice("29,99 €")).toBe(2999);
    expect(parsePrice("£1,299.00")).toBe(129900);
    expect(parsePrice("1.299,50")).toBe(129950);
    expect(parsePrice("30")).toBe(3000);
    expect(parsePrice(45.5)).toBe(4550);
    expect(parsePrice("free")).toBeNull();
  });

  it("show in pounds", () => {
    expect(formatPrice(2999)).toBe("£29.99");
  });
});
