import type { ReactNode } from "react";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
      {hasSupabaseEnv() ? (
        children
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Accounts aren&apos;t set up yet. Add the Supabase settings to <code>.env.local</code> (see{" "}
          <code>.env.example</code>).
        </p>
      )}
    </section>
  );
}
