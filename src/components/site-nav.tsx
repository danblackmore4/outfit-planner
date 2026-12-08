import Link from "next/link";
import { Suspense } from "react";
import { getAccount } from "@/lib/account/session";

// The main sections of the app. `as const` makes TypeScript treat this as a fixed, read-only list.
const links = [
  { href: "/create", label: "Create" },
  { href: "/wardrobe", label: "Wardrobe" },
  { href: "/explore", label: "Explore" },
] as const;

const linkClass =
  "rounded-full px-2 py-1.5 text-muted transition-colors hover:bg-border/60 hover:text-foreground sm:px-3";

/** "Sign in", or the signed-in person's initial linking to their profile. Reads cookies, so it streams in. */
async function AccountLink() {
  const account = await getAccount();
  if (!account) {
    return (
      <Link href="/sign-in" className="rounded-full bg-accent px-3 py-1.5 font-medium text-accent-foreground">
        Sign in
      </Link>
    );
  }
  const name = account.profile.displayName || account.profile.username || "?";
  return (
    <Link
      href="/profile"
      aria-label="Your profile"
      className="grid size-8 place-items-center rounded-full bg-accent/10 font-semibold text-accent"
    >
      {name.slice(0, 1).toUpperCase()}
    </Link>
  );
}

export function SiteNav() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface/90 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="whitespace-nowrap font-semibold tracking-tight">
          Outfit Planner
        </Link>
        <ul className="flex items-center gap-0.5 text-sm sm:gap-1">
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={linkClass}>
                {link.label}
              </Link>
            </li>
          ))}
          <li className="ml-1 min-w-8">
            <Suspense fallback={<span className="block size-8" />}>
              <AccountLink />
            </Suspense>
          </li>
        </ul>
      </nav>
    </header>
  );
}
