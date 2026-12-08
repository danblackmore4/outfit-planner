"use server";

// Server Actions: functions that run on the server but can be passed to a
// <form action={...}>. The browser posts the form, Next.js runs the function.
// Everything here re-checks its input, because anyone can post anything.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  birthDateProblem,
  normaliseUsername,
  passwordProblem,
  safeNextPath,
  usernameProblem,
} from "@/lib/account/rules";
import { createClient } from "@/lib/supabase/server";

/** What a form shows after an action: a general error, errors per field, or a success message. */
export type FormState = {
  error?: string;
  fieldErrors?: Partial<Record<string, string>>;
  message?: string;
  /** Typed values are sent back so the form keeps them after an error. */
  values?: Record<string, string>;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** The site's own address, for links in emails and the Google return trip. */
async function siteOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocol = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function signUp(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = {
    email: text(formData, "email"),
    username: normaliseUsername(text(formData, "username")),
    displayName: text(formData, "displayName"),
    birthDate: text(formData, "birthDate"),
  };
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const next = safeNextPath(text(formData, "next"));

  const fieldErrors: FormState["fieldErrors"] = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fieldErrors.email = "Please enter a valid email address.";
  fieldErrors.password = passwordProblem(password) ?? undefined;
  fieldErrors.username = usernameProblem(values.username) ?? undefined;
  fieldErrors.birthDate = birthDateProblem(values.birthDate) ?? undefined;
  if (values.displayName.length > 50) fieldErrors.displayName = "Names can be at most 50 characters.";
  if (Object.values(fieldErrors).some(Boolean)) return { fieldErrors, values };

  const supabase = await createClient();
  const { data: available } = await supabase.rpc("username_available", { name: values.username });
  if (available === false) return { fieldErrors: { username: "That username is taken." }, values };

  const { data, error } = await supabase.auth.signUp({
    email: values.email,
    password,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      // Picked up by the database trigger that creates the profile.
      data: { username: values.username, display_name: values.displayName, birth_date: values.birthDate },
    },
  });
  if (error) return { error: friendlyAuthError(error.message), values };

  // With email confirmation off (handy while building), the person is signed in straight away.
  if (data.session) redirect(next);
  return { message: `Nearly there! We've sent a link to ${values.email}. Open it to finish signing up.` };
}

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const next = safeNextPath(text(formData, "next"));
  if (!email || !password) return { error: "Enter your email and password.", values: { email } };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendlyAuthError(error.message), values: { email } };
  redirect(next);
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNextPath(text(formData, "next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect(`/sign-in?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** For new Google sign-ups: pick a username and give a birth date. */
export async function finishProfile(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = {
    username: normaliseUsername(text(formData, "username")),
    displayName: text(formData, "displayName"),
    birthDate: text(formData, "birthDate"),
  };
  const next = safeNextPath(text(formData, "next"));
  const needsBirthDate = text(formData, "needsBirthDate") === "yes";

  const fieldErrors: FormState["fieldErrors"] = {
    username: usernameProblem(values.username) ?? undefined,
    birthDate: needsBirthDate ? (birthDateProblem(values.birthDate) ?? undefined) : undefined,
    displayName: values.displayName.length > 50 ? "Names can be at most 50 characters." : undefined,
  };
  if (Object.values(fieldErrors).some(Boolean)) return { fieldErrors, values };

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(next)}`);

  if (needsBirthDate) {
    const { error } = await supabase.from("profile_private").update({ birth_date: values.birthDate }).eq("id", userId);
    if (error) return { error: error.message.includes("13 or older") ? error.message : "Couldn't save your date of birth.", values };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ username: values.username, display_name: values.displayName || null })
    .eq("id", userId);
  if (error) {
    if (error.code === "23505") return { fieldErrors: { username: "That username is taken." }, values };
    return { error: "Couldn't save your profile. Please try again.", values };
  }
  redirect(next);
}

export async function updateProfile(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = {
    username: normaliseUsername(text(formData, "username")),
    displayName: text(formData, "displayName"),
    bio: text(formData, "bio"),
  };
  const fieldErrors: FormState["fieldErrors"] = {
    username: usernameProblem(values.username) ?? undefined,
    displayName: values.displayName.length > 50 ? "Names can be at most 50 characters." : undefined,
    bio: values.bio.length > 160 ? "Bios can be at most 160 characters." : undefined,
  };
  if (Object.values(fieldErrors).some(Boolean)) return { fieldErrors, values };

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) redirect("/sign-in?next=/profile");

  const { error } = await supabase
    .from("profiles")
    .update({ username: values.username, display_name: values.displayName || null, bio: values.bio || null })
    .eq("id", userId);
  if (error) {
    if (error.code === "23505") return { fieldErrors: { username: "That username is taken." }, values };
    return { error: "Couldn't save your profile. Please try again.", values };
  }
  return { message: "Saved.", values };
}

/** Supabase's messages are written for developers; these are for people. */
function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match.";
  if (m.includes("email not confirmed")) return "Please open the link we emailed you first.";
  if (m.includes("already registered")) return "There's already an account with that email. Try signing in.";
  if (m.includes("rate limit")) return "Too many tries. Please wait a minute and try again.";
  if (m.includes("database error")) return "Couldn't create your account. Please check your details.";
  return "Something went wrong. Please try again.";
}
