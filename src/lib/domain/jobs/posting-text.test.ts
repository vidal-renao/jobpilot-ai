import { describe, expect, it } from "vitest";
import { draftFromPostingText, portalUrlInText, titleAppearsInText } from "./posting-text";

// Copied from an Indeed job page on a phone (links kept as Markdown by the browser).
const INDEED = `IT Support Engineer
[NSC Global](https://ch.indeed.com/cmp/Nsc-Global-2?campaignid=mobvjcmp&from=mobviewjob&tk=1k551hcvuhc15800&fromjk=2a58ca1a02e33a4e)
·
2.6
Basel, BS
Homeoffice
100%
[Jetzt bewerben](https://smartapply.indeed.com/beta/indeedapply/applybyapplyablejobid?indeedApplyableJobId=a994fa50&pingbackUrl=https%3A%2F%2Fgdc.indeed.com%2Fconv%3Fjk%3D2a58ca1a02e33a4e)
Stellenbeschreibung
Keine Gehaltsinformationen angegeben
100%
Homeoffice in Basel, BS
Vollständige Stellenbeschreibung
Overview:
NSC Global is seeking an IT Support Engineer to provide dedicated on-site support within a GMP (Good Manufacturing Practice) manufacturing environment.
Responsibilities:

* Provide deskside and walk-up support for Windows desktops, laptops, mobile devices, and Microsoft 365 applications.
* Diagnose and resolve hardware, software, operating system, and user-related issues.`;

describe("draftFromPostingText", () => {
  it("fills title, company, place, workload, link and description from a copied Indeed page", () => {
    const draft = draftFromPostingText(INDEED);
    expect(draft.title).toBe("IT Support Engineer");
    expect(draft.company).toBe("NSC Global");
    expect(draft.location).toBe("Basel, BS");
    expect(draft.workload).toBe("100%");
    expect(draft.url).toBe("https://ch.indeed.com/viewjob?jk=2a58ca1a02e33a4e");
    expect(draft.summary?.startsWith("NSC Global is seeking an IT Support Engineer")).toBe(true);
    expect(draft.summary).not.toContain("Jetzt bewerben");
    expect(draft.skills).toEqual(expect.arrayContaining(["Microsoft 365"]));
    expect(draft.quality).toBe("structured");
  });

  it("works on plain text without links (company from the line after the title)", () => {
    const draft = draftFromPostingText("ICT Supporter 80-100 %\nKanton Basel-Stadt\nBasel, BS\n\nIhre Aufgaben\nSupport für Windows 11 und Intune.\nIhre Ansprechperson: Frau Anna Muster");
    expect(draft).toMatchObject({ title: "ICT Supporter 80-100 %", company: "Kanton Basel-Stadt", location: "Basel, BS", workload: "80-100%", url: null });
    expect(draft.contact).toEqual({ gender: "f", name: "Anna Muster", source: "ad" });
  });

  it("finds the vacancy link and never invents one", () => {
    expect(portalUrlInText("see https://ch.indeed.com/jobs?q=it&vjk=254979cba65e27c8.")).toBe("https://ch.indeed.com/viewjob?jk=254979cba65e27c8");
    expect(portalUrlInText("no link here")).toBeNull();
    expect(draftFromPostingText("").quality).toBe("none");
  });
});

describe("titleAppearsInText", () => {
  it("accepts the posting of the saved title and rejects a different one", () => {
    const text = "IT Support Engineer\nNSC Global\nBasel, BS\nVollständige Stellenbeschreibung\nSupport für Windows.";
    expect(titleAppearsInText("IT Support Engineer (m/w/d) 80-100%", text)).toBe(true);
    expect(titleAppearsInText("Fullstack Web Developer", text)).toBe(false);
    expect(titleAppearsInText("ICT-Supporter:in 100 %", "Wir suchen eine/n ICT Supporter:in für unser Team")).toBe(true);
  });
});

describe("place and address from pasted posting text", () => {
  it("finds a header town without canton and the full address when stated", () => {
    expect(draftFromPostingText("(Junior) Software Engineer - Logistics Platform (w/m/d)\nDigitec Galaxus AG\nZurich\n80% - 100%\nProduct Development\nWir suchen dich.").location).toBe("Zürich");
    expect(draftFromPostingText("System Engineer\nMuster AG\nIhre Aufgaben\nKontakt: Muster AG, Pfingstweidstrasse 60b, 8005 Zürich").location).toBe("Pfingstweidstrasse 60b, 8005 Zürich");
  });
});
