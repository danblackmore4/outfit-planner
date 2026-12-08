// Prices are stored as whole pence ("minor units") so adding them up is exact:
// in floating point, 0.1 + 0.2 is 0.30000000000000004.

/** Reads "£29.99", "29,99 €", "1,299.00" or "30" as minor units (2999, 2999, 129900, 3000). */
export function parsePrice(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? Math.round(input * 100) : null;
  let s = input.replace(/[^\d.,]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) {
    // A comma decimal ("29,99") if followed by 1-2 digits, else a thousands comma ("1,299").
    s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else {
    s = s.replace(/,/g, "");
  }
  const value = Number(s);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export function formatPrice(minor: number, currency = "GBP"): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
}
