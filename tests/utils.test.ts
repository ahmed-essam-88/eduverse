import { describe, expect, it } from "vitest";
import { money, pct, slugify, truncate } from "@/lib/utils";

describe("slugify", () => {
  it("creates url-safe slugs and never returns an empty string", () => {
    expect(slugify("Foundations of Machine Learning")).toBe("foundations-of-machine-learning");
    expect(slugify("  Next.js & React!! ")).toBe("next-js-react");
    expect(slugify("???")).toBe("course");
  });
});

describe("pct", () => {
  it("never divides by zero", () => {
    expect(pct(0, 0)).toBe(0);
    expect(pct(3, 4)).toBe(75);
  });
});

describe("money", () => {
  it("shows Free for a zero amount", () => {
    expect(money(0)).toBe("Free");
    expect(money(900)).toBe("$9.00");
  });
});

describe("truncate", () => {
  it("shortens long text with an ellipsis", () => {
    expect(truncate("abcdef", 4)).toBe("abc…");
    expect(truncate("abc", 10)).toBe("abc");
  });
});
