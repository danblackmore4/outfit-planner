"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(account)/actions";
import { updateItem } from "@/app/wardrobe/actions";
import { FormError, primaryButton } from "@/components/account/field";
import { type ItemDetails, ItemFields } from "./item-fields";

export function EditItemForm({ id, initial }: { id: string; initial: ItemDetails }) {
  const [state, formAction, pending] = useActionState(updateItem, {} as FormState);
  const values = (state.values as ItemDetails | undefined) ?? initial;
  return (
    <form action={formAction} className="space-y-4" key={JSON.stringify(state.values ?? {})}>
      <input type="hidden" name="id" value={id} />
      <FormError message={state.error} />
      <ItemFields values={values} errors={state.fieldErrors as Partial<Record<keyof ItemDetails, string>>} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
