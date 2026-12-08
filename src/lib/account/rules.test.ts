import { describe, expect, it } from "vitest";
import { ageOn, birthDateProblem, normaliseUsername, safeNextPath, usernameProblem } from "./rules";

const today = new Date(Date.UTC(2026, 11, 8)); // 8 December 2026

describe("usernames", () => {
  it("are tidied before checking", () => {
    expect(normaliseUsername("  @Dan_B ")).toBe("dan_b");
  });

  it("allow letters, numbers, dots and underscores", () => {
    expect(usernameProblem("dan.b_99")).toBeNull();
    expect(usernameProblem("da")).toMatch(/at least 3/);
    expect(usernameProblem("dan b")).toMatch(/only letters/);
    expect(usernameProblem("a".repeat(21))).toMatch(/at most 20/);
  });
});

describe("the age check", () => {
  it("counts whole years, turning a year older on the birthday", () => {
    expect(ageOn("2013-12-08", today)).toBe(13);
    expect(ageOn("2013-12-09", today)).toBe(12);
  });

  it("lets people in from their 13th birthday", () => {
    expect(birthDateProblem("2013-12-08", today)).toBeNull();
    expect(birthDateProblem("2013-12-09", today)).toMatch(/13 or older/);
  });

  it("rejects impossible and future dates", () => {
    expect(birthDateProblem("2001-02-30", today)).toMatch(/real date/);
    expect(birthDateProblem("1800-01-01", today)).toMatch(/real date/);
    expect(birthDateProblem("2030-01-01", today)).toMatch(/future/);
    expect(birthDateProblem("", today)).toMatch(/real date/);
  });
});

describe("redirects after signing in", () => {
  it("stay on this site", () => {
    expect(safeNextPath("/wardrobe?list=wishlist")).toBe("/wardrobe?list=wishlist");
    expect(safeNextPath("https://evil.example")).toBe("/wardrobe");
    expect(safeNextPath("//evil.example")).toBe("/wardrobe");
    expect(safeNextPath("/\\evil.example")).toBe("/wardrobe");
    expect(safeNextPath(null, "/profile")).toBe("/profile");
  });
});
