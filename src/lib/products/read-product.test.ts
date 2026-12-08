import { describe, expect, it } from "vitest";
import { readProduct } from "./read-product";

const PAGE = "https://shop.example/products/jeans";

describe("reading product pages", () => {
  it("uses JSON-LD product data", () => {
    const html = `<html><head><script type="application/ld+json">
      {"@context":"https://schema.org","@type":"Product","name":"Straight Leg Jeans","brand":{"@type":"Brand","name":"Acme"},
       "image":["/img/jeans.jpg"],"offers":{"@type":"Offer","price":"39.99","priceCurrency":"GBP","availability":"https://schema.org/InStock"}}
    </script></head></html>`;
    expect(readProduct(html, PAGE)).toEqual({
      name: "Straight Leg Jeans",
      brand: "Acme",
      imageUrl: "https://shop.example/img/jeans.jpg",
      priceMinor: 3999,
      currency: "GBP",
      inStock: true,
    });
  });

  it("finds products inside @graph and product groups", () => {
    const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":"ProductGroup","name":"Wrap Dress",
      "hasVariant":[{"@type":"Product","image":"https://cdn.example/dress.jpg","offers":{"price":55,"priceCurrency":"gbp","availability":"OutOfStock"}}]}]}</script>`;
    const product = readProduct(html, PAGE);
    expect(product.name).toBe("Wrap Dress");
    expect(product.imageUrl).toBe("https://cdn.example/dress.jpg");
    expect(product.priceMinor).toBe(5500);
    expect(product.currency).toBe("GBP");
    expect(product.inStock).toBe(false);
  });

  it("falls back to the sharing tags, in either attribute order", () => {
    const html = `<head><title>Ignored</title>
      <meta content="Linen Shirt &amp; Co" property="og:title">
      <meta property="og:image" content="//cdn.example/shirt.png">
      <meta property="product:price:amount" content="25.00"><meta property="product:price:currency" content="GBP"></head>`;
    expect(readProduct(html, PAGE)).toMatchObject({
      name: "Linen Shirt & Co",
      imageUrl: "https://cdn.example/shirt.png",
      priceMinor: 2500,
      currency: "GBP",
    });
  });

  it("skips broken JSON and unsafe image links", () => {
    const html = `<script type="application/ld+json">{not json</script><meta property="og:image" content="javascript:alert(1)">`;
    expect(readProduct(html, PAGE).imageUrl).toBeNull();
  });
});
