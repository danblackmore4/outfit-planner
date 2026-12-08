import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = { title: "Profile · Outfit Planner" };

export default function ProfilePage() {
  return (
    <PlaceholderPage
      title="Profile"
      description="Your outfits, saved outfits, outfit calendar and folders."
      phase={5}
    />
  );
}
