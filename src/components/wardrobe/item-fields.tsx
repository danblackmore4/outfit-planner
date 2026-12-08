"use client";

import { Field } from "@/components/account/field";
import type { Category } from "@/lib/clothing/garments";
import type { WardrobeList } from "@/lib/supabase/database.types";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/wardrobe/category";

export type ItemDetails = {
  name: string;
  category: Category | "";
  list: WardrobeList;
  brand: string;
  price: string;
  productUrl: string;
};

type ItemFieldsProps = {
  values: ItemDetails;
  onChange?: (changes: Partial<ItemDetails>) => void;
  errors?: Partial<Record<keyof ItemDetails, string>>;
  /** Shown under the category when it was guessed from the name. */
  categoryHint?: string;
};

const selectClass =
  "mt-1 block w-full rounded-lg border border-border bg-surface px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/20";

/**
 * The item's details. Works both "controlled" (the add flow passes onChange and
 * owns the values) and as a plain form (the edit page posts it to a server action).
 */
export function ItemFields({ values, onChange, errors = {}, categoryHint }: ItemFieldsProps) {
  // Controlled inputs need `value`; plain form inputs need `defaultValue`.
  const bind = <K extends keyof ItemDetails>(key: K) =>
    onChange
      ? { value: values[key], onChange: (e: { target: { value: string } }) => onChange({ [key]: e.target.value } as Partial<ItemDetails>) }
      : { defaultValue: values[key] };

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-medium">Which list?</legend>
        <div className="mt-1 flex gap-2">
          {(["owned", "wishlist"] as const).map((list) => (
            <label
              key={list}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm has-checked:border-accent has-checked:bg-accent/5"
            >
              <input
                type="radio"
                name="list"
                value={list}
                className="accent-accent"
                {...(onChange
                  ? { checked: values.list === list, onChange: () => onChange({ list }) }
                  : { defaultChecked: values.list === list })}
              />
              {list === "owned" ? "I own it" : "Wishlist"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Name" name="name" required maxLength={100} error={errors.name} {...bind("name")} />
      <div className="text-sm">
        <label htmlFor="item-category" className="font-medium">
          Category
        </label>
        <select id="item-category" name="category" required className={selectClass} {...bind("category")}>
          <option value="" disabled>
            Choose…
          </option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        {errors.category ? (
          <p className="mt-1 text-red-700">{errors.category}</p>
        ) : categoryHint ? (
          <p className="mt-1 text-muted">{categoryHint}</p>
        ) : null}
      </div>
      <Field label="Brand (optional)" name="brand" maxLength={60} error={errors.brand} {...bind("brand")} />
      <Field label="Price in £ (optional)" name="price" inputMode="decimal" placeholder="29.99" error={errors.price} {...bind("price")} />
      <Field
        label="Shop link (optional)"
        name="productUrl"
        type="url"
        placeholder="https://"
        error={errors.productUrl}
        hint="Needed later to share outfits publicly."
        {...bind("productUrl")}
      />
    </div>
  );
}

/** Checks the details; returns errors per field (empty when all is well). */
export function itemProblems(values: ItemDetails): Partial<Record<keyof ItemDetails, string>> {
  const problems: Partial<Record<keyof ItemDetails, string>> = {};
  if (!values.name.trim()) problems.name = "Give it a name.";
  if (!values.category) problems.category = "Choose a category.";
  if (values.price.trim() && !/^\s*£?\s*\d+([.,]\d{1,2})?\s*$/.test(values.price)) problems.price = "Enter a price like 29.99.";
  if (values.productUrl.trim() && !/^https?:\/\/\S+\.\S+/.test(values.productUrl.trim())) problems.productUrl = "Enter a full link starting with https://.";
  return problems;
}
