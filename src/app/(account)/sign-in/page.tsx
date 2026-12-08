import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import { SignInForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Sign in · Outfit Planner" };

export default function SignInPage() {
  return (
    <AuthCard title="Sign in">
      {/* The form reads the URL (?next=), which only exists per request, so it streams in. */}
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthCard>
  );
}
