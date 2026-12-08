// Reads product details out of a shop's product page HTML.
// Most shops publish them for search engines as JSON-LD ("structured data");
// when that's missing, the page's sharing tags (Open Graph) usually have a title and image.

export type ProductInfo = {
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
  /** In minor units (pence). */
  priceMinor: number | null;
  currency: string | null;
  inStock: boolean | null;
};

import { parsePrice } from "@/lib/wardrobe/price";

// `unknown` is the safe "could be anything" type: TypeScript makes us check before using it.
type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
}

function firstString(value: unknown): string | null {
  for (const item of asArray(value)) {
    if (typeof item === "string" && item.trim()) return item.trim();
    if (typeof item === "number") return String(item);
    if (isObject(item)) {
      const inner = firstString(item.url ?? item.name ?? item["@id"] ?? item.contentUrl);
      if (inner) return inner;
    }
  }
  return null;
}

export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function isProduct(node: JsonObject): boolean {
  return asArray(node["@type"]).some((t) => typeof t === "string" && /^(Product|ProductGroup|IndividualProduct)$/i.test(t));
}

/** Finds Product objects anywhere in the JSON-LD, including inside @graph lists. */
function findProducts(value: unknown, found: JsonObject[] = [], depth = 0): JsonObject[] {
  if (depth > 6) return found;
  for (const item of asArray(value)) {
    if (!isObject(item)) continue;
    if (isProduct(item)) found.push(item);
    if (item["@graph"]) findProducts(item["@graph"], found, depth + 1);
    if (item.mainEntity) findProducts(item.mainEntity, found, depth + 1);
  }
  return found;
}

function fromJsonLd(html: string): Partial<ProductInfo> {
  const scripts = html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, body] of scripts) {
    let data: unknown;
    try {
      data = JSON.parse(body.trim());
    } catch {
      continue; // Some shops publish broken JSON; skip it.
    }
    const product = findProducts(data)[0];
    if (!product) continue;

    // A ProductGroup lists its sizes and colours as variants, each with its own offer.
    const variant = asArray(product.hasVariant).find(isObject);
    const offers = asArray(product.offers ?? (variant ? variant.offers : undefined)).filter(isObject);
    const offer = offers[0];
    const price = offer ? (offer.price ?? offer.lowPrice ?? (isObject(offer.priceSpecification) ? offer.priceSpecification.price : undefined)) : undefined;
    const availability = offer ? firstString(offer.availability) : null;

    return {
      name: firstString(product.name),
      brand: firstString(product.brand),
      imageUrl: firstString(product.image ?? variant?.image),
      priceMinor: parsePrice(typeof price === "number" || typeof price === "string" ? price : null),
      currency: offer ? firstString(offer.priceCurrency) : null,
      inStock: availability ? /InStock|LimitedAvailability|PreOrder|OnlineOnly/i.test(availability) : null,
    };
  }
  return {};
}

function metaContent(html: string, key: string): string | null {
  // Matches <meta property="og:image" content="..."> with the attributes in either order.
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${escaped}["'][^>]*content\\s*=\\s*["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]*(?:property|name|itemprop)\\s*=\\s*["']${escaped}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (match?.[1]?.trim()) return decodeEntities(match[1].trim());
  }
  return null;
}

function fromMetaTags(html: string): Partial<ProductInfo> {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const amount = metaContent(html, "product:price:amount") ?? metaContent(html, "og:price:amount");
  return {
    name: metaContent(html, "og:title") ?? metaContent(html, "twitter:title") ?? (title ? decodeEntities(title.trim()) : null),
    brand: metaContent(html, "product:brand") ?? metaContent(html, "og:brand"),
    imageUrl: metaContent(html, "og:image:secure_url") ?? metaContent(html, "og:image") ?? metaContent(html, "twitter:image"),
    priceMinor: parsePrice(amount),
    currency: metaContent(html, "product:price:currency") ?? metaContent(html, "og:price:currency"),
  };
}

/** Product details from a page, preferring structured data and filling gaps from the sharing tags. */
export function readProduct(html: string, pageUrl: string): ProductInfo {
  const ld = fromJsonLd(html);
  const meta = fromMetaTags(html);
  const image = ld.imageUrl ?? meta.imageUrl ?? null;
  let imageUrl: string | null = null;
  if (image) {
    try {
      const resolved = new URL(decodeEntities(image), pageUrl);
      if (resolved.protocol === "https:" || resolved.protocol === "http:") imageUrl = resolved.href;
    } catch {
      imageUrl = null;
    }
  }
  const currency = (ld.currency ?? meta.currency ?? null)?.toUpperCase() ?? null;
  return {
    name: ld.name ? decodeEntities(ld.name) : (meta.name ?? null),
    brand: ld.brand ? decodeEntities(ld.brand) : (meta.brand ?? null),
    imageUrl,
    priceMinor: ld.priceMinor ?? meta.priceMinor ?? null,
    currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
    inStock: ld.inStock ?? null,
  };
}
