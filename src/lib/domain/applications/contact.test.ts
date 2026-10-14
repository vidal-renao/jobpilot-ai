import { describe, expect, it } from "vitest";
import { contactFromPosting } from "./letter";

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
