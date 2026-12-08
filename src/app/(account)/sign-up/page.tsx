import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import { SignUpForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Create an account · Outfit Planner" };

export default function SignUpPage() {
  return (
    <AuthCard title="Create an account">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthCard>
  );
}
