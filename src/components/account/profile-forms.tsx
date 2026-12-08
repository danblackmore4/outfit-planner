"use client";

import { useActionState } from "react";
import { type FormState, finishProfile, updateProfile } from "@/app/(account)/actions";
import { MINIMUM_AGE } from "@/lib/account/rules";
import { Field, FormError, primaryButton } from "./field";

type FinishProfileFormProps = {
  next: string;
  needsBirthDate: boolean;
  suggestedName: string | null;
};

export function FinishProfileForm({ next, needsBirthDate, suggestedName }: FinishProfileFormProps) {
  const [state, formAction, pending] = useActionState(finishProfile, {} as FormState);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" key={JSON.stringify(state.values ?? {})}>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="needsBirthDate" value={needsBirthDate ? "yes" : "no"} />
      <FormError message={state.error} />
      <Field
        label="Username"
        name="username"
        required
        defaultValue={state.values?.username}
        hint="Letters, numbers, dots and underscores. People see this."
        error={errors.username}
      />
      <Field
        label="Name (optional)"
        name="displayName"
        defaultValue={state.values?.displayName ?? suggestedName ?? ""}
        error={errors.displayName}
      />
      {needsBirthDate && (
        <Field
          label="Date of birth"
          name="birthDate"
          type="date"
          required
          defaultValue={state.values?.birthDate}
          hint={`You need to be ${MINIMUM_AGE} or older. Only you can see this.`}
          error={errors.birthDate}
        />
      )}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}

type EditProfileFormProps = {
  username: string;
  displayName: string;
  bio: string;
};

export function EditProfileForm({ username, displayName, bio }: EditProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfile, {
    values: { username, displayName, bio },
  } as FormState);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" key={JSON.stringify(state.values ?? {})}>
      <FormError message={state.error} />
      <Field label="Username" name="username" required defaultValue={state.values?.username} error={errors.username} />
      <Field label="Name" name="displayName" defaultValue={state.values?.displayName} error={errors.displayName} />
      <Field label="Bio" name="bio" maxLength={160} defaultValue={state.values?.bio} error={errors.bio} hint="Up to 160 characters." />
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={`${primaryButton} w-auto px-6`}>
          {pending ? "Saving…" : "Save"}
        </button>
        {state.message && !pending && (
          <span role="status" className="text-sm text-emerald-700">
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
