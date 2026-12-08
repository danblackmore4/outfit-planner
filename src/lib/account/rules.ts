// Rules for account details, shared by the forms (instant feedback) and the
// server actions (the real check). The database enforces the same rules again.

export const MINIMUM_AGE = 13;

/** 3 to 20 characters: lower-case letters, numbers, dots and underscores. */
export const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;

export function normaliseUsername(value: string): string {
  return value.trim().toLowerCase().replace(/^@/, "");
}

/** Returns a message to show, or null when the username is fine. */
export function usernameProblem(username: string): string | null {
  if (username.length < 3) return "Usernames need at least 3 characters.";
  if (username.length > 20) return "Usernames can be at most 20 characters.";
  if (!USERNAME_PATTERN.test(username)) return "Use only letters, numbers, dots and underscores.";
  return null;
}

/** Whole years between a birth date and today. Dates are "YYYY-MM-DD" strings. */
export function ageOn(birthDate: string, today: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Rejects impossible dates like 2001-02-30, which Date would roll over.
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  let age = today.getUTCFullYear() - year;
  const beforeBirthday =
    today.getUTCMonth() < month - 1 || (today.getUTCMonth() === month - 1 && today.getUTCDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}

/** Returns a message to show, or null when the birth date is allowed. */
export function birthDateProblem(birthDate: string, today = new Date()): string | null {
  const age = ageOn(birthDate, today);
  if (age === null || age > 120) return "Please enter your real date of birth.";
  if (age < 0) return "That date is in the future.";
  if (age < MINIMUM_AGE) return `You need to be ${MINIMUM_AGE} or older to use the app.`;
  return null;
}

export const PASSWORD_MIN_LENGTH = 8;

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Passwords need at least ${PASSWORD_MIN_LENGTH} characters.`;
  return null;
}

/**
 * Only lets "next" redirects go to pages on this site, so a link like
 * /sign-in?next=https://evil.example can't send people elsewhere.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/wardrobe"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
