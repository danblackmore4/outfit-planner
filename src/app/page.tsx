import Link from "next/link";

export default function Home() {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16">
      <h1 className="max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">
        Plan, create and share your outfits.
      </h1>
      <p className="mt-4 max-w-prose text-lg text-muted">
        Build looks on a body shaped like yours, plan them on a calendar, and find
        inspiration from other people&apos;s outfits.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/create"
          className="rounded-full bg-accent px-5 py-2.5 font-medium text-accent-foreground transition-opacity hover:opacity-90"
        >
          Create an outfit
        </Link>
        <Link
          href="/explore"
          className="rounded-full border border-border px-5 py-2.5 font-medium transition-colors hover:bg-border/60"
        >
          Explore outfits
        </Link>
      </div>
    </section>
  );
}
