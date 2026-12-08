import { type NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/account/session";
import { FetchProblem, readLimited, safeFetch } from "@/lib/products/safe-fetch";

const ALLOWED = /^image\/(jpeg|png|webp|avif|gif)$/;

// GET ?url= → the image's bytes. Shops' images usually can't be read by our page
// directly (the browser blocks it), so the server fetches them on its behalf.
export async function GET(request: NextRequest) {
  if (!(await getAccount())) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const url = request.nextUrl.searchParams.get("url") ?? "";

  try {
    const { response } = await safeFetch(url, "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8");
    const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!ALLOWED.test(type)) throw new FetchProblem("That link isn't a picture we can use.");
    const bytes = await readLimited(response, 12_000_000);
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "content-type": type,
        "cache-control": "private, max-age=600",
        // Served as a download-only image: never run as a page on our site.
        "content-security-policy": "default-src 'none'; sandbox",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    const message = error instanceof FetchProblem ? error.message : "Couldn't get that picture.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
