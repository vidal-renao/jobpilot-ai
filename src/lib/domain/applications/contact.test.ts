import { describe, expect, it } from "vitest";
import { addressFrom, contactFromPosting, genderFromRole } from "./letter";

describe("contactFromPosting", () => {
  it("takes the name next to the HR signature (Gebrüder Egli style)", () => {
    const ad = "Wir freuen uns auf deine Bewerbung.\nGebrüder Egli Maschinen AG\nHuman Ressources\nHeidi Egli\nT: +41 71 000 00 00";
    expect(contactFromPosting(ad)).toEqual({ gender: "x", name: "Heidi Egli", source: "ad" });
  });

  it("reads labelled and title-introduced contacts with gender", () => {
    expect(contactFromPosting("Ihre Ansprechperson: Frau Anna Muster, HR")).toEqual({ gender: "f", name: "Anna Muster", source: "ad" });
    expect(contactFromPosting("Contact: Mr John Smith")).toEqual({ gender: "m", name: "John Smith", source: "ad" });
    expect(contactFromPosting("Bei Fragen hilft dir Herr Peter von Allmen gerne weiter.")).toEqual({ gender: "m", name: "Peter von Allmen", source: "ad" });
    expect(contactFromPosting("Peter Meier, HR Business Partner\nTel. 061 000 00 00")).toEqual({ gender: "x", name: "Peter Meier", source: "ad" });
  });

  it("requires first name and surname; never invents one", () => {
    expect(contactFromPosting("Kontakt: Frau Muster")).toBeNull();
    expect(contactFromPosting("Sehr geehrte Damen und Herren\nHuman Resources\nTalent Acquisition Team")).toBeNull();
    expect(contactFromPosting("Kontaktieren Sie uns. Wir freuen uns auf Sie")).toBeNull();
    expect(contactFromPosting(null)).toBeNull();
  });
});

describe("contactFromPosting — 'Ihre Kontakte' blocks (Psychiatrie Baselland style)", () => {
  const blocks = "Ihre Kontakte\nBei Fragen zur Stelle\nDaniel Mundschin\nICT Manager Infrastruktur\n+41 61 553 61 63\nBei Fragen zur Bewerbung\nUrsula Hofmeier\nHR Bereichsverantwortliche\n+41 61 553 50 53\nIhr Arbeitsort\nPsychiatrie Baselland\nBienentalstrasse 7\nPostfach 599\n4410 Liestal";
  const expected = {
    gender: "f", name: "Ursula Hofmeier", source: "ad", role: "HR Bereichsverantwortliche", phone: "+41 61 553 50 53",
    jobContact: { name: "Daniel Mundschin", role: "ICT Manager Infrastruktur", phone: "+41 61 553 61 63" },
  };

  it("addresses the application contact and keeps the position contact with role and phone", () => {
    expect(contactFromPosting(blocks)).toEqual(expected);
  });

  it("reads the same block when the line breaks were lost", () => {
    expect(contactFromPosting(blocks.replace(/\n/g, " "))).toEqual(expected);
  });

  it("never takes a role line for a person", () => {
    expect(contactFromPosting("Human Resources\nHR Bereichsverantwortliche")).toBeNull();
    expect(contactFromPosting("Ursula Hofmeier\nHR Bereichsverantwortliche\n+41 61 553 50 53")).toEqual({ gender: "f", name: "Ursula Hofmeier", source: "ad" });
  });

  it("uses a single block as the contact", () => {
    expect(contactFromPosting("Bei Fragen zur Stelle\nPeter Muster\nLeiter Informatik\n061 000 00 00")).toEqual({ gender: "m", name: "Peter Muster", source: "ad", role: "Leiter Informatik", phone: "061 000 00 00" });
  });
});

describe("genderFromRole", () => {
  it("reads German feminine/masculine job titles and leaves neutral ones open", () => {
    expect(genderFromRole("HR Bereichsverantwortliche")).toBe("f");
    expect(genderFromRole("Leiterin Personal")).toBe("f");
    expect(genderFromRole("Leiter Informatik")).toBe("m");
    expect(genderFromRole("ICT Manager Infrastruktur")).toBe("x");
    expect(genderFromRole("HR Business Partner")).toBe("x");
  });
});

describe("addressFrom — P.O. box", () => {
  it("keeps 'Postfach' as its own line between street and postal code", () => {
    expect(addressFrom("Bienentalstrasse 7\nPostfach 599\n4410 Liestal")).toEqual(["Bienentalstrasse 7", "Postfach 599", "CH-4410 Liestal"]);
    expect(addressFrom("Bienentalstrasse 7, Postfach 599, 4410 Liestal")).toEqual(["Bienentalstrasse 7", "Postfach 599", "CH-4410 Liestal"]);
  });
});
