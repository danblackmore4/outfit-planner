import "server-only";
import { redirect } from "next/navigation";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

// The "data access layer": every server page asks this file who is signed in,
// rather than reading cookies itself. One place to get it right.

export type Profile = {
  id: string;
  username: string | null;
  displayName: string | null;
  bio: string | null;
};

export type Account = {
  userId: string;
  email: string | null;
  profile: Profile;
  /** True until the person has a username and a birth date (Google sign-ups add them after signing in). */
  needsSetup: boolean;
};

/** The signed-in person, or null. Reads cookies, so call it inside a <Suspense> boundary. */
export async function getAccount(): Promise<Account | null> {
  if (!hasSupabaseEnv()) return null;
  const supabase = await createClient();
  // getClaims checks the session token's signature, so it can't be faked by editing the cookie.
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return null;

  const [{ data: profile }, { data: details }] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, bio").eq("id", claims.sub).maybeSingle(),
    supabase.from("profile_private").select("birth_date").eq("id", claims.sub).maybeSingle(),
  ]);
  if (!profile) return null;

  return {
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile: {
      id: profile.id,
      username: profile.username,
      displayName: profile.display_name,
      bio: profile.bio,
    },
    needsSetup: !profile.username || !details?.birth_date,
  };
}

/**
 * For pages that need a finished account. Sends signed-out people to sign in
 * (and back here afterwards), and new Google sign-ups to finish their profile.
 */
export async function requireAccount(returnTo: string): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  if (account.needsSetup) redirect(`/welcome?next=${encodeURIComponent(returnTo)}`);
  return account;
}
