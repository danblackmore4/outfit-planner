import { describe, expect, it } from "vitest";
import { checkProductUrl, isPublicAddress } from "./address";

describe("safe product links", () => {
  it("allows normal shop links", () => {
    expect(checkProductUrl("https://www.shop.example/p/123?colour=blue")).toHaveProperty("url");
  });

  it.each([
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://10.0.0.5/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:7f00:1]/",
    "http://[::7f00:1]/",
    "http://intranet/",
    "http://printer.local/",
    "ftp://shop.example/",
    "https://user:pass@shop.example/",
    "https://shop.example:8080/",
    "not a link",
  ])("refuses %s", (link) => {
    expect(checkProductUrl(link)).toHaveProperty("problem");
  });

  it("knows public from private addresses", () => {
    expect(isPublicAddress("151.101.1.1")).toBe(true);
    expect(isPublicAddress("2a04:4e42::1")).toBe(true);
    expect(isPublicAddress("192.168.1.10")).toBe(false);
    expect(isPublicAddress("fd00::1")).toBe(false);
  });
});
