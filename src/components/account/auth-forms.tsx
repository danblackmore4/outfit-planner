"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { type FormState, signIn, signInWithGoogle, signUp } from "@/app/(account)/actions";
import { MINIMUM_AGE } from "@/lib/account/rules";
import { Field, FormError, primaryButton, secondaryButton } from "./field";

const initialState: FormState = {};

const LINK_ERRORS: Record<string, string> = {
  link: "That sign-in link didn't work. It may have expired, so please try again.",
  google: "Couldn't start Google sign-in. Please try again.",
};

/** Reads ?next= so people return to the page they were trying to open. */
function useNext(): string {
  return useSearchParams().get("next") ?? "/wardrobe";
}

function GoogleButton({ next }: { next: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <button type="submit" className={secondaryButton}>
        Continue with Google
      </button>
    </form>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function SignInForm() {
  const next = useNext();
  const linkError = LINK_ERRORS[useSearchParams().get("error") ?? ""];
  // useActionState runs the server action and keeps whatever it returns (errors, messages) as state.
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <div className="space-y-5">
      <GoogleButton next={next} />
      <Divider />
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <FormError message={state.error ?? linkError} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="font-medium text-accent">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignUpForm() {
  const next = useNext();
  const [state, formAction, pending] = useActionState(signUp, initialState);
  const errors = state.fieldErrors ?? {};

  if (state.message) {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        {state.message}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <GoogleButton next={next} />
      <Divider />
      {/* key resets the inputs to the returned values after each attempt */}
      <form action={formAction} className="space-y-4" key={JSON.stringify(state.values ?? {})}>
        <input type="hidden" name="next" value={next} />
        <FormError message={state.error} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={errors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          error={errors.password}
        />
        <Field
          label="Username"
          name="username"
          autoComplete="username"
          required
          defaultValue={state.values?.username}
          hint="Letters, numbers, dots and underscores. People see this."
          error={errors.username}
        />
        <Field
          label="Name (optional)"
          name="displayName"
          autoComplete="name"
          defaultValue={state.values?.displayName}
          error={errors.displayName}
        />
        <Field
          label="Date of birth"
          name="birthDate"
          type="date"
          required
          defaultValue={state.values?.birthDate}
          hint={`You need to be ${MINIMUM_AGE} or older. Only you can see this.`}
          error={errors.birthDate}
        />
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Creating your account…" : "Create account"}
        </button>
      </form>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="font-medium text-accent">
          Sign in
        </Link>
      </p>
    </div>
  );
}
