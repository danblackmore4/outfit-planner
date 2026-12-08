import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = { title: "Explore · Outfit Planner" };

export default function ExplorePage() {
  return (
    <PlaceholderPage
      title="Explore"
      description="Browse public outfits and popular folders, save them, or remix them as your own."
      phase={6}
    />
  );
}
