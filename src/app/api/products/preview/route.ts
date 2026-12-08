import { type NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/account/session";
import { readProduct } from "@/lib/products/read-product";
import { FetchProblem, readLimited, safeFetch } from "@/lib/products/safe-fetch";

// POST { url } → the product's name, brand, price and image, read from the shop's page.
export async function POST(request: NextRequest) {
  // Signed-in people only, so this can't be used as a free proxy by anyone on the internet.
  if (!(await getAccount())) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const url = typeof body === "object" && body !== null && "url" in body ? String(body.url) : "";

  try {
    const { response, finalUrl } = await safeFetch(url, "text/html,application/xhtml+xml");
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("html")) throw new FetchProblem("That link isn't a web page.");
    const html = new TextDecoder().decode(await readLimited(response, 3_000_000));
    const product = readProduct(html, finalUrl);
    if (!product.name && !product.imageUrl) {
      throw new FetchProblem("Couldn't find the product on that page.");
    }
    return NextResponse.json({ product, url: finalUrl });
  } catch (error) {
    const message = error instanceof FetchProblem ? error.message : "Couldn't read that page.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
