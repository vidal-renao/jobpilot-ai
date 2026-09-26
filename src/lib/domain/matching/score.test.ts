import { describe, it, expect } from "vitest";
import { skillCoverage } from "./score";

describe("skill coverage grounded in selected master facts", () => {
  it("does not invent a score without skills or requirements", () => {
    expect(skillCoverage(["SQL"], [])).toBeNull();
    expect(skillCoverage([], [{ id: "a", display_name: "SQL" }])).toBeNull();
  });
  it("provides traceable coverage and explicit missing skills", () => {
    expect(skillCoverage(["SQL", "sql", "Python"], [{ id: "owned-master-id", display_name: " SQL " }]))
      .toMatchObject({ match_score: 50, gaps: ["Python"], evidence: [{ requirement: "sql", masterSkillId: "owned-master-id" }] });
  });
  it("does not infer experience, aliases or substring skills", () => {
    expect(skillCoverage(["Java", "GMP"], [{ id: "a", display_name: "JavaScript" }]))
      .toMatchObject({ match_score: 0, gaps: ["Java", "GMP"], evidence: [] });
  });
});
