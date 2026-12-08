import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseEnv, getSupabaseEnv } from "./env";

// Refreshes the user's Supabase session (if any) before the page renders,
// and copies any updated auth cookies onto the response.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Before Supabase is set up, let every request through unchanged.
  if (!hasSupabaseEnv()) return response;

  const { url, publishableKey } = getSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Triggers the refresh. Don't put other code between creating the client and this call.
  await supabase.auth.getClaims();

  return response;
}
