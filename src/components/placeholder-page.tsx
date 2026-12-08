// Props are the inputs a component takes. Declaring their type means
// TypeScript flags any page that forgets one or passes the wrong kind.
type PlaceholderPageProps = {
  title: string;
  description: string;
  phase: number;
};

export function PlaceholderPage({ title, description, phase }: PlaceholderPageProps) {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 max-w-prose text-muted">{description}</p>
      <p className="mt-6 inline-block rounded-full border border-border px-3 py-1 text-xs text-muted">
        Coming in phase {phase}
      </p>
    </section>
  );
}
