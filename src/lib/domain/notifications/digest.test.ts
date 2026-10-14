import { describe, expect, it } from "vitest";
import { buildDigest, newTopic, TOPIC_PATTERN } from "./digest";

describe("buildDigest", () => {
  it("returns nothing when there is nothing new", () => {
    expect(buildDigest({ newJobs: 0, followUps: 0, replies: 0 })).toBeNull();
  });
  it("summarises counts only, singular and plural", () => {
    expect(buildDigest({ newJobs: 1, followUps: 0, replies: 0 })?.message).toBe("1 oferta nueva");
    expect(buildDigest({ newJobs: 5, followUps: 2, replies: 1 })?.message).toBe("5 ofertas nuevas · 1 respuesta de empresa · 2 seguimientos pendientes");
  });
});

describe("newTopic", () => {
  it("creates a long URL-safe topic that passes validation", () => {
    let seed = 7;
    const topic = newTopic((n) => Uint8Array.from({ length: n }, () => (seed = (seed * 31 + 11) % 256)));
    expect(topic).toMatch(/^jobpilot-[A-Za-z0-9_-]{24}$/);
    expect(TOPIC_PATTERN.test(topic)).toBe(true);
  });
  it("rejects short or unsafe topics", () => {
    expect(TOPIC_PATTERN.test("short")).toBe(false);
    expect(TOPIC_PATTERN.test("jobpilot-abc/../../etc-passwd-xxxx")).toBe(false);
  });
});
