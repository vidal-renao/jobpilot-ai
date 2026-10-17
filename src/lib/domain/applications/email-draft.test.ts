import { describe, expect, it } from "vitest";
import { applicationEmailIn, defaultEmail } from "./email-draft";

describe("applicationEmailIn", () => {
  it("prefers the HR / jobs mailbox stated in the posting", () => {
    expect(applicationEmailIn("Fragen: info@egli.ch. Bewerbung an bewerbung@egli.ch.")).toBe("bewerbung@egli.ch");
    expect(applicationEmailIn("Kontakt: heidi.egli@egli.ch")).toBe("heidi.egli@egli.ch");
    expect(applicationEmailIn("noreply@jobs.ch")).toBeNull();
    expect(applicationEmailIn(null)).toBeNull();
  });
});

describe("defaultEmail", () => {
  it("writes a short cover e-mail in the documents' language from existing data only", () => {
    const draft = defaultEmail({ locale: "de", position: "System Engineer", salutation: "Sehr geehrte Frau Egli", senderName: "Vidal Reñao", senderContact: ["Basel", "+41 79 000 00 00", "vidal@example.com", "linkedin.com/in/x"] });
    expect(draft.subject).toBe("Bewerbung als System Engineer");
    expect(draft.body.startsWith("Sehr geehrte Frau Egli,\n\n")).toBe(true);
    expect(draft.body).toContain("Freundliche Grüsse\nVidal Reñao\n+41 79 000 00 00\nvidal@example.com");
    expect(draft.body).not.toContain("linkedin");
    expect(defaultEmail({ locale: "en", position: "Engineer", salutation: "Dear Ms Doe,", senderName: "V", senderContact: [] }).body.startsWith("Dear Ms Doe,\n")).toBe(true);
  });
});
