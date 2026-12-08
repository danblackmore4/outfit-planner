import { type NextRequest, NextResponse } from "next/server";
import { safeNextPath } from "@/lib/account/rules";
import { createClient } from "@/lib/supabase/server";

// Where people land after clicking the email link or coming back from Google.
// The URL carries a one-time code, which we swap for a signed-in session.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL(`/sign-in?error=link&next=${encodeURIComponent(next)}`, origin));
}
