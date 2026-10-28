import { describe, expect, it } from "vitest";
import { draftFromPostingText, portalUrlInText, titleAppearsInText, workplaceInText } from "./posting-text";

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
    const withAddress = draftFromPostingText("System Engineer\nMuster AG\nIhre Aufgaben\nKontakt: Muster AG, Pfingstweidstrasse 60b, 8005 Zürich");
    expect(withAddress.location).toBe("Zürich");
    expect(withAddress.companyAddress).toBe("Pfingstweidstrasse 60b, 8005 Zürich");
  });
});

// Agency posting: the workplace is labelled; the agency's own office address sits in the footer.
const AGENCY = `IT Supporter (Onsite) 100%
Oniko AG
Anstellungsort: Basel
Festanstellung
Deine Aufgaben
Du betreust die Anwender vor Ort und löst Probleme mit Windows-Arbeitsplätzen, Hardware und Peripheriegeräten.
Dein Profil
Erfahrung im IT-Support, sehr gute Deutschkenntnisse.
Kontakt: Oniko AG, Tägerhardstrasse 119a, 5430 Wettingen, 056 484 22 00`;

describe("labelled workplace vs. employer address", () => {
  it("keeps the Anstellungsort as workplace and the footer address only for the letter", () => {
    const draft = draftFromPostingText(AGENCY);
    expect(draft.location).toBe("Basel");
    expect(draft.companyAddress).toBe("Tägerhardstrasse 119a, 5430 Wettingen");
    expect(draft.company).toBe("Oniko AG");
    expect(draft.skills).toEqual(expect.arrayContaining(["Hardware", "Windows-Clients", "Peripheriegeräte"]));
  });

  it("reads the label on its own line and ignores 'Standort' without a colon", () => {
    expect(workplaceInText("Systemtechniker\nArbeitsort\nZug\nDeine Aufgaben")).toBe("Zug");
    expect(workplaceInText("Work location: Basel, BS")).toBe("Basel, BS");
    expect(workplaceInText("Unser Standort in Zürich wächst")).toBeNull();
    expect(workplaceInText("Anstellungsort: irgendwo im Ausland")).toBeNull();
  });
});

// Indeed header with the employer and the town on one line and the pay line under the title.
const HIREX = `2nd Level Support Engineer M365
Hirex GmbH - Basel, BS
CHF 40 - CHF 55 an hour
Im Rahmen eines 12-monatigen Projekts erfolgt die Sicherstellung eines stabilen Betriebs der Microsoft 365 Umgebung.
Aufgaben
* 2nd Level Support für Microsoft 365
* Bearbeitung von Tickets nach SLA
Qualifikation
* Erfahrung mit Ticket Systemen`;

describe("draftFromPostingText — pay line and 'Company - Town' header", () => {
  it("never takes the pay line as title or company and splits 'Hirex GmbH - Basel, BS'", () => {
    const draft = draftFromPostingText(HIREX);
    expect(draft.title).toBe("2nd Level Support Engineer M365");
    expect(draft.company).toBe("Hirex GmbH");
    expect(draft.location).toBe("Basel, BS");
    expect(draft.skills).toEqual(expect.arrayContaining(["Microsoft 365", "SLA", "Ticketsystem"]));
  });

  it("skips a pay line placed above the title", () => {
    const draft = draftFromPostingText(`CHF 90'000 - CHF 110'000 pro Jahr\n${HIREX}`);
    expect(draft.title).toBe("2nd Level Support Engineer M365");
    expect(draft.company).toBe("Hirex GmbH");
  });
});

describe("draftFromPostingText — logo alt text and 'Ihre Kontakte' (jobs.ch copy)", () => {
  // Synthetic fixture shaped like a jobs.ch page copy; contacts and address as published by Psychiatrie Baselland.
  const page = [
    "Company logo for, Psychiatrie Baselland.",
    "ICT System Engineer 80-100%",
    "Psychiatrie Baselland",
    "Ihre Aufgaben",
    "Betrieb und Weiterentwicklung der Server- und Netzwerkinfrastruktur",
    "Ihre Kontakte",
    "Bei Fragen zur Stelle", "Daniel Mundschin", "ICT Manager Infrastruktur", "+41 61 553 61 63",
    "Bei Fragen zur Bewerbung", "Ursula Hofmeier", "HR Bereichsverantwortliche", "+41 61 553 50 53",
    "Ihr Arbeitsort", "Psychiatrie Baselland", "Bienentalstrasse 7", "Postfach 599", "4410 Liestal",
  ].join("\n");

  it("skips the logo line for the title, keeps the employer and the P.O. box, and reads both contacts", () => {
    const draft = draftFromPostingText(page);
    expect(draft.title).toBe("ICT System Engineer 80-100%");
    expect(draft.company).toBe("Psychiatrie Baselland");
    expect(draft.companyAddress).toBe("Bienentalstrasse 7, Postfach 599, 4410 Liestal");
    expect(draft.location).toBe("Liestal");
    expect(draft.contact).toMatchObject({ name: "Ursula Hofmeier", gender: "f", phone: "+41 61 553 50 53", jobContact: { name: "Daniel Mundschin", phone: "+41 61 553 61 63" } });
  });
});
