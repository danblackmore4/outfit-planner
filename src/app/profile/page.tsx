import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/(account)/actions";
import { EditProfileForm } from "@/components/account/profile-forms";
import { requireAccount } from "@/lib/account/session";

export const metadata: Metadata = { title: "Profile · Outfit Planner" };

export default function ProfilePage() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10">
      <Suspense fallback={<p className="text-muted">Loading your profile…</p>}>
        <Profile />
      </Suspense>
    </section>
  );
}

async function Profile() {
  const { profile, email } = await requireAccount("/profile");
  const name = profile.displayName || profile.username;

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_320px]">
      <div>
        <div className="flex items-center gap-4">
          <div aria-hidden className="grid size-16 place-items-center rounded-full bg-accent/10 text-2xl font-semibold text-accent">
            {(name ?? "?").slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <p className="text-muted">@{profile.username}</p>
          </div>
        </div>
        {profile.bio && <p className="mt-4 max-w-prose">{profile.bio}</p>}

        <div className="mt-10 rounded-2xl border border-dashed border-border p-6 text-sm text-muted">
          Your outfits, saved outfits, outfit calendar and folders will appear here (phase 5).
        </div>
      </div>

      <aside className="space-y-6">
        <h2 className="font-semibold">Edit profile</h2>
        <EditProfileForm
          username={profile.username ?? ""}
          displayName={profile.displayName ?? ""}
          bio={profile.bio ?? ""}
        />
        <div className="border-t border-border pt-4 text-sm text-muted">
          <p>Signed in as {email}</p>
          <form action={signOut} className="mt-2">
            <button type="submit" className="font-medium text-accent">
              Sign out
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
