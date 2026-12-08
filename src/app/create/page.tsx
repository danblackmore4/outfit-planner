import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = { title: "Create · Outfit Planner" };

export default function CreatePage() {
  return (
    <PlaceholderPage
      title="Outfit creator"
      description="Shape your body, add clothes from your wardrobe, and layer them into an outfit."
      phase={2}
    />
  );
}
