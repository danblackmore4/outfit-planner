import Link from "next/link";

// The main sections of the app. `as const` makes TypeScript treat this as a fixed, read-only list.
const links = [
  { href: "/create", label: "Create" },
  { href: "/explore", label: "Explore" },
  { href: "/profile", label: "Profile" },
] as const;

export function SiteNav() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface/90 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="font-semibold tracking-tight">
          Outfit Planner
        </Link>
        <ul className="flex gap-1 text-sm">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="rounded-full px-3 py-1.5 text-muted transition-colors hover:bg-border/60 hover:text-foreground"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
