import { describe, expect, it } from "vitest";
import { certificateCode, toVisual } from "@/lib/certificates";

describe("certificateCode", () => {
  it("uses the documented format and a safe alphabet", () => {
    for (let i = 0; i < 50; i++) {
      const code = certificateCode();
      expect(code).toMatch(/^EDU-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
      expect(code).not.toMatch(/[IO01]/);
    }
  });

  it("is random enough to avoid collisions in a small sample", () => {
    const codes = new Set(Array.from({ length: 500 }, () => certificateCode()));
    expect(codes.size).toBe(500);
  });
});

describe("toVisual", () => {
  it("leaves Latin text untouched", () => {
    expect(toVisual("Mariam Adel")).toBe("Mariam Adel");
  });

  it("converts Arabic to presentation forms", () => {
    const visual = toVisual("أحمد");
    expect(visual).not.toBe("أحمد");
    expect(visual.length).toBeGreaterThan(0);
  });
});
