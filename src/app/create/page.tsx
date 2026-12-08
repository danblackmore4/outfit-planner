import type { Metadata } from "next";
import { Creator } from "@/components/creator/creator";

export const metadata: Metadata = { title: "Create · Outfit Planner" };

export default function CreatePage() {
  return <Creator />;
}
