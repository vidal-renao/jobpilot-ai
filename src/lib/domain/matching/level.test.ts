import { describe, expect, it } from "vitest";
import { matchLabel, matchLevel } from "./level";

describe("matchLevel", () => {
  it("bands scores green / orange / orange-red / red", () => {
    expect([100, 80, 79, 50, 49, 30, 29, 0].map(matchLevel)).toEqual(["high", "high", "medium", "medium", "low", "low", "minimal", "minimal"]);
  });
  it("has no band without a score", () => {
    expect(matchLevel(null)).toBe("none");
    expect(matchLabel("none")).toBe("Sin puntuación");
    expect(matchLabel("high")).toBe("Encaje alto");
  });
});
