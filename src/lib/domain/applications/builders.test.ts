import { describe, it, expect } from "vitest";
import { detectJobLanguage, documentLocaleFor } from "./language";
import { buildApplicationCv, type CvSource } from "./cv-builder";
import { buildLetter, cleanPosition, contactFromAd, mostRelevantExperience, salutationFor, projectEngagement } from "./letter";
import { focusCv, forEngagement, jobFocus } from "./relevance";

const P = "11111111-1111-4111-8111-111111111111";
const source = (locale: CvSource["locale"], translations: [string, Record<string, unknown>][] = []): CvSource => ({
  locale,
  person: { fullName: "Vidal Reñao Lopelo", headline: "Headline", summary: null, location: "Basel", phone: "+41 00", contactEmail: "v@example.com", linkedinUrl: "https://linkedin.com/in/v", portfolioUrl: null, githubUrl: null, photoUrl: "https://p.example/Photo.jpg" },
  profile: { id: P, targetRole: "Soporte IT y Sistemas", summary: "Resumen es" },
  work: [
    { id: "w1", title: "Ingeniero freelance", company: "Autónomo · Freelance", location: "Suiza", periodLabel: "2025 – Actualidad", startDate: null, endDate: null, description: null, achievements: ["Plataformas cloud"] },
    { id: "w2", title: "Soporte IT", company: "Lutelco", location: "Zaragoza", periodLabel: "2021 – 2023", startDate: null, endDate: null, description: null, achievements: ["Soporte a 500+ usuarios con Microsoft 365", "Active Directory y VLAN"] },
    { id: "w3", title: "No seleccionada", company: "X", location: null, periodLabel: "2010", startDate: null, endDate: null, description: null, achievements: [] },
  ],
  education: [], certifications: [],
  skills: [{ id: "s1", displayName: "VLAN", category: "Redes" }, { id: "s2", displayName: "Impresoras", category: "Puesto de trabajo" }],
  languages: [{ id: "l1", languageName: "Alemán", proficiency: "B2" }, { id: "l2", languageName: "Español", proficiency: "native" }],
  selected: { work: ["w1", "w2"], education: [], certifications: [], skills: ["s1", "s2"], languages: ["l1", "l2"] },
  translations: new Map(translations),
  profileBase: null,
});
const german: [string, Record<string, unknown>][] = [
  [P, { target_role: "IT-Support & Systemtechnik", specialties: "Windows · M365", summary: "Profil de", competencies: ["ITIL"], availability: "Sofort verfügbar", residency: "EU-Bürger | Ausweis B", license: "Führerschein B" }],
  ["w1", { title: "IT & KI Solutions Engineer", company: "Selbstständig · Freelance", location: "Schweiz", period: "2025 – Heute", achievements: ["Betreibe Plattformen"] }],
  ["w2", { title: "IT-Support Spezialist", company: "Lutelco", location: "Zaragoza", period: "2021 – 2023", achievements: ["Betreute 500+ Benutzer mit Microsoft 365", "Active Directory und VLAN"] }],
  ["s2", { display_name: "Drucker", category: "Arbeitsplatz" }],
  ["l1", { language_name: "Deutsch", level: "B2" }],
];

describe("detectJobLanguage", () => {
  it("reads gender markers and function words, defaults to German without signal", () => {
    expect(detectJobLanguage({ position: "ICT Supporter (m/w/d) 80-100%" })).toEqual({ locale: "de", confident: true });
    expect(detectJobLanguage({ position: "Technicien informatique (H/F)", summary: "Vous rejoignez une équipe pour le support" }).locale).toBe("fr");
    expect(detectJobLanguage({ position: "IT Support Engineer", summary: "You will join our team and support the users with Microsoft 365" })).toEqual({ locale: "en", confident: true });
    expect(detectJobLanguage({ position: "Service Desk Agent" })).toEqual({ locale: "de", confident: false });
    expect(documentLocaleFor("fr")).toBe("en");
    expect(detectJobLanguage({ position: "Senior Frontend Engineer - React", location: "Lugano, TI" })).toEqual({ locale: "it", confident: false });
    expect(detectJobLanguage({ position: "IT Support Engineer", location: "Lausanne" }).locale).toBe("fr");
    expect(detectJobLanguage({ position: "ICT Supporter (m/w/d)", location: "Lugano, TI" }).locale).toBe("de");
    expect(documentLocaleFor("it")).toBe("en");
    // English-only title without any German marker (big-tech ads in Zurich are written in English).
    expect(detectJobLanguage({ position: "HID Algorithms Software Engineer", location: "Zürich, ZH" })).toEqual({ locale: "en", confident: false });
    expect(detectJobLanguage({ position: "Informatiker Systemtechnik", location: "Zürich" }).locale).toBe("de");
  });
  it("cleans gender markers and workload from the position", () => {
    expect(cleanPosition("ICT Supporter (m/w/d) 80-100%")).toBe("ICT Supporter");
    expect(cleanPosition("Technicien (H/F) – 100%")).toBe("Technicien");
    expect(cleanPosition("IT Business Partner")).toBe("IT Business Partner");
    expect(cleanPosition("Software Tester (100%)")).toBe("Software Tester");
  });
});

describe("buildApplicationCv", () => {
  it("uses stored translations, falls back to master text and reports each missing translation", () => {
    const { cv, gaps } = buildApplicationCv(source("de", german));
    expect(cv.person).toMatchObject({ title: "IT-Support & Systemtechnik", availability: "Sofort verfügbar", footer: ["EU-Bürger | Ausweis B", "Führerschein B"], photoUrl: "https://p.example/Photo.jpg" });
    expect(cv.labels.experience).toBe("Berufserfahrung");
    expect(cv.experience.map((e) => e.title)).toEqual(["IT & KI Solutions Engineer", "IT-Support Spezialist"]);
    expect(cv.knowledge).toEqual([{ area: "Redes", items: ["VLAN"] }, { area: "Arbeitsplatz", items: ["Drucker"] }]);
    expect(cv.languages).toEqual([{ sourceId: "l1", name: "Deutsch", level: "B2" }, { sourceId: "l2", name: "Español", level: "Muttersprache" }]);
    expect(gaps).toEqual(["Sin versión en alemán: idioma «Español»"]);
  });

  it("Spanish needs no translations and English without any reports every gap", () => {
    expect(buildApplicationCv(source("es")).gaps).toEqual([]);
    const { cv, gaps } = buildApplicationCv(source("en"));
    expect(cv.person.title).toBe("Soporte IT y Sistemas");
    expect(gaps).toContain("Sin versión en inglés: título y resumen del perfil");
    expect(gaps).toContain("Sin versión en inglés: experiencia «Soporte IT»");
  });
});

describe("buildLetter", () => {
  const withLanguages = (locale: "de" | "en" | "es") => {
    const src = source(locale, locale === "de" ? german : []);
    src.languages.push({ id: "l3", languageName: "Italienisch", proficiency: "passive" });
    src.selected.languages.push("l3");
    if (locale === "de") src.translations.set("l3", { language_name: "Italienisch", level: "Passives Verständnis (über Spanisch)" });
    return buildApplicationCv(src).cv;
  };

  it("opens with a role-specific hook, cites the relevant experience truthfully and only literal skills", () => {
    const cv = withLanguages("de");
    expect(mostRelevantExperience(cv, ["Microsoft 365", "VLAN"])?.company).toBe("Lutelco");
    const letter = buildLetter(cv, { id: "job-1", position: "ICT Supporter (m/w/d) 80-100%", company: "Muster AG", location: "Basel" }, ["Microsoft 365", "VLAN"], "de");
    expect(letter.subject).toBe("Bewerbung als ICT Supporter");
    expect(letter.salutation).toBe("Sehr geehrte Damen und Herren");
    expect(letter.paragraphs[0]).toMatch(/^(wenn die IT reibungslos läuft|stabile Systeme und schneller)/);
    expect(letter.paragraphs[0]).not.toMatch(/grossem Interesse/i);
    expect(letter.paragraphs[0]).toContain("ICT Supporter bei Muster AG");
    expect(letter.paragraphs[0]).toContain("Microsoft 365 und VLAN – die Schwerpunkte aus Ihrem Inserat – gehören zu den Kenntnissen, die ich in meinem Lebenslauf beschreibe.");
    expect(letter.paragraphs[1]).toMatch(/^Besonders relevant für diese Stelle ist meine Erfahrung als IT-Support Spezialist bei Lutelco\. Einige Beispiele:\n– Betreute 500\+ Benutzer/);
    expect(letter.paragraphs.join(" ")).not.toContain("Zuletzt");
    // Further competencies fit the role family and never repeat the skills already named in the opening.
    expect(letter.paragraphs).toContain("Weitere Schwerpunkte meines Lebenslaufs: ITIL.");
    expect(letter.paragraphs.join(" ")).not.toMatch(/fundierte Praxis|bereits in der Praxis/);
    expect(letter.paragraphs.find((p) => p.startsWith("Sprachlich"))).toBe("Sprachlich bin ich breit aufgestellt: Deutsch (B2) und Español (Muttersprache). Italienisch: Passives Verständnis (über Spanisch).");
    expect(letter.closing).toBe("Freundliche Grüsse");
  });

  it("is stable per job but varies between jobs", () => {
    const cv = withLanguages("de");
    const a = (id: string) => buildLetter(cv, { id, position: "ICT Supporter", company: "X AG", location: null }, [], "de").paragraphs[0];
    expect(a("same")).toBe(a("same"));
    const openings = new Set(["a", "b", "c", "d", "e", "f"].map(a));
    expect(openings.size).toBeGreaterThan(1);
  });

  it("addresses the contact person when known, from the ad or entered by the user", () => {
    expect(contactFromAd("Ihre Ansprechperson: Frau Anna Muster, HR")).toEqual({ gender: "f", name: "Anna Muster", source: "ad" });
    expect(contactFromAd("Contact: Mr John Smith")).toEqual({ gender: "m", name: "John Smith", source: "ad" });
    expect(contactFromAd("Wir freuen uns auf Sie")).toBeNull();
    expect(salutationFor("de", { gender: "f", name: "Anna Muster", source: "user" })).toBe("Sehr geehrte Frau Muster");
    expect(salutationFor("de", { gender: "m", name: "Peter Meier", source: "user" })).toBe("Sehr geehrter Herr Meier");
    expect(salutationFor("de", { gender: "x", name: "Alex Keller", source: "user" })).toBe("Guten Tag Alex Keller");
    expect(salutationFor("en", { gender: "f", name: "Jane Doe", source: "user" })).toBe("Dear Ms Doe,");
    expect(salutationFor("es", null)).toBe("Estimado equipo de selección:");
    const letter = buildLetter(withLanguages("de"), { position: "Supporter", company: "X", location: null }, [], "de", { gender: "f", name: "Anna Muster", source: "ad" });
    expect(letter.salutation).toBe("Sehr geehrte Frau Muster");
  });

  it("cites the evidence the ad talks about; own products only those of the role's field; freelance named only when it is the evidence", () => {
    const src = source("de", german);
    src.translations.set("w1", { title: "IT & KI Solutions Engineer", company: "Selbstständig · Freelance", location: "Schweiz", period: "2025 – Heute", achievements: ["Betreibe Plattformen", "Setze Helpdesk-Systeme mit SLA um", "Aktives Produktionsportfolio: Ticket System, MatchPoint AI"] });
    const cv = buildApplicationCv(src).cv;
    const letter = buildLetter(cv, { id: "j", position: "Supporter", company: "Company not specified", location: null }, [], "de");
    expect(letter.paragraphs[0]).not.toContain("Company not specified");
    // A support ad: the support role is the evidence, not the latest freelance platforms.
    expect(letter.paragraphs[1]).toMatch(/^Besonders relevant für diese Stelle ist meine Erfahrung als IT-Support Spezialist bei Lutelco/);
    expect(letter.paragraphs.join(" ")).not.toContain("Produktionsportfolio");
    // Own projects are quoted verbatim from the portfolio: no sentence of the generator's own.
    expect(letter.paragraphs.find((p) => p.includes("Aus meinen eigenen IT-Projekten:"))).toContain("Aus meinen eigenen IT-Projekten:\n– Setze Helpdesk-Systeme mit SLA um");
    expect(letter.paragraphs.join(" ")).not.toMatch(/Rollenmodell|Wissensdatenbank/);
    expect(letter.paragraphs.join(" ")).not.toContain("MatchPoint AI");
    // An AI ad: the freelance AI work is the evidence and is phrased as such; all products are named.
    const ai = buildLetter(cv, { id: "j2", position: "KI Engineer", company: "Acme", location: null }, [], "de");
    expect(ai.paragraphs[1]).toMatch(/^Meine aktuelle Tätigkeit: IT & KI Solutions Engineer\./);
    expect(ai.paragraphs.find((p) => p.includes("Parallel dazu"))).toContain("darunter Ticket System, MatchPoint AI.");
    expect(letter.paragraphs.some((p) => p.includes("Schwerpunkte aus Ihrem Inserat"))).toBe(false);
    const en = buildLetter(withLanguages("en"), { id: "k", position: "Frontend Engineer - React", company: "Acme", location: null }, ["VLAN"], "en");
    expect(en.salutation).toBe("Dear Hiring Team,");
    expect(en.paragraphs[0]).toMatch(/^(I do not just build|Products people enjoy|Your Frontend Engineer - React vacancy at Acme describes)/);
    expect(en.paragraphs[0]).toContain("VLAN – a focus area of your ad – is among the skills described in my CV.");
  });

  it("AI roles get an AI opening, AI-related proof and no network or Windows content", () => {
    const src = source("de", german);
    src.translations.set("w1", { title: "IT & KI Solutions Engineer", company: "Selbstständig · Freelance", location: "Schweiz", period: "2025 – Heute", achievements: ["Betreue Windows-Clients im Netzwerk", "Baue KI-Automatisierung mit Claude und Supabase", "Aktives Produktionsportfolio: MatchPoint AI"] });
    // As in preparePackage: the letter is built from the CV focused on the job.
    const cv = focusCv(buildApplicationCv(src).cv, jobFocus("AI Engineer (m/w/d)", ["Python", "LLM"], ""), new Date("2026-10-11")).cv;
    const letter = buildLetter(cv, { id: "ai-1", position: "AI Engineer (m/w/d)", company: "Helvetia", location: "Basel", skills: ["Python", "LLM"] }, [], "de");
    expect(letter.paragraphs[0]).toMatch(/^(KI schafft dann echten Mehrwert|Ihre Stelle als AI Engineer bei Helvetia verbindet)/);
    expect(letter.paragraphs[1]).toContain("Baue KI-Automatisierung mit Claude und Supabase");
    expect(letter.paragraphs.join(" ")).not.toMatch(/Windows|Netzwerk|VLAN/);
    expect(letter.paragraphs.find((p) => p.includes("Parallel dazu"))).toContain("von der Architektur bis zum laufenden Betrieb");
    const en = buildLetter(cv, { id: "ai-2", position: "Software Engineer", company: "Acme", location: null, skills: ["Generative AI"] }, [], "en");
    expect(en.paragraphs[0]).toMatch(/^(AI creates real value|Your Software Engineer role at Acme combines)/);
  });
});

describe("buildLetter: permanent position, commitment and daily language", () => {
  const all = { seeksPermanent: true, openToTravel: true, openToRelocation: true, openToOnCall: true, flexibleHours: true, dailyLanguageId: "l1" };
  const freelanceCv = (locale: "de" | "en" | "es") => {
    const src = source(locale, locale === "de" ? german : []);
    return buildApplicationCv(src).cv;
  };
  const job = { id: "j", position: "System Engineer (m/w/d)", company: "Muster AG", location: "Chur", summary: "Sie leisten Pikettdienst im Team und betreuen unsere Standorte." };

  it("seeking a permanent position: employment evidence, no freelance label, only what the ad asks for, daily German", () => {
    const letter = buildLetter(freelanceCv("de"), job, [], "de", null, all);
    const text = letter.paragraphs.join("\n");
    expect(letter.paragraphs[1]).toMatch(/^Besonders relevant für diese Stelle ist meine Erfahrung als IT-Support Spezialist bei Lutelco/);
    expect(text).not.toMatch(/selbstständig|Freelance/);
    expect(text).toContain("Ich suche bewusst eine Festanstellung: Ich möchte mich langfristig in ein Team einbringen, Verantwortung übernehmen und gemeinsam mit Muster AG wachsen.");
    expect(text).toContain("Pikettdienst ist, wie in Ihrem Inserat beschrieben, für mich kein Hindernis, sondern Teil der Aufgabe.");
    // Not asked by the ad: no travel, flexible hours or relocation sentence.
    expect(text).not.toMatch(/Reisetätigkeit|flexible Arbeitszeiten|ziehe ich/);
    expect(text).toContain("Mein Deutsch nutze ich täglich – im Beruf wie im Alltag –, verständige mich gut und bilde mich laufend weiter.");
    expect(letter.paragraphs.length).toBeLessThanOrEqual(8);
  });

  it("answers mandatory requirements the ad states: driving licence and Swiss vocational equivalence", () => {
    const cv = freelanceCv("de");
    cv.education.push({ sourceId: "e1", title: "Höherer Berufsabschluss (DAI)", detail: "Zaragoza · vergleichbar mit Informatiker/in EFZ" });
    const text = buildLetter(cv, { ...job, summary: "Abgeschlossene Lehre EFZ als Informatiker. Führerschein Kategorie B (zwingend)." }, [], "de", null, all).paragraphs.join("\n");
    expect(text).toContain("Den Führerschein B besitze ich, wie in Ihrem Inserat gefordert.");
    expect(text).toContain("Meine höhere Berufsausbildung ist vergleichbar mit Informatiker/in EFZ.");
    expect(buildLetter(cv, job, [], "de", null, all).paragraphs.join("\n")).not.toMatch(/Führerschein|EFZ/);
  });

  it("mentions only what the user ticked and the ad asks for, in English and Spanish too", () => {
    const en = buildLetter(freelanceCv("en"), { ...job, summary: null }, [], "en", null, { ...all, openToOnCall: false, openToRelocation: false, dailyLanguageId: null }).paragraphs.join("\n");
    expect(en).not.toMatch(/on-call|relocate|travel|every day|freelance/);
    expect(en).toContain("I am deliberately looking for a permanent position");
    const es = buildLetter(freelanceCv("es"), job, [], "es", null, all).paragraphs.join("\n");
    expect(es).toContain("Las guardias, como indica su anuncio, son para mí parte del trabajo, no un obstáculo.");
    expect(es).not.toMatch(/los viajes|mudarme|autónomo/);
    expect(es).toContain("Uso el alemán a diario");
  });

  it("without stated commitment the letter adds nothing about it", () => {
    const text = buildLetter(freelanceCv("de"), job, [], "de").paragraphs.join("\n");
    expect(text).not.toMatch(/Festanstellung|Pikett|ziehe ich|täglich/);
  });
});

describe("employer address in the letter", () => {
  it("reads street and postal code literally from the location or the posting", async () => {
    const { addressFrom } = await import("./letter");
    expect(addressFrom("Pfingstweidstrasse 60b, 8005 Zürich")).toEqual(["Pfingstweidstrasse 60b", "CH-8005 Zürich"]);
    expect(addressFrom(null, "Digitec Galaxus AG\nPfingstweidstrasse 60b\nCH - 8005 Zürich")).toEqual(["Pfingstweidstrasse 60b", "CH-8005 Zürich"]);
    expect(addressFrom("Landstrasse 12, 9490 Vaduz")).toEqual(["Landstrasse 12", "FL-9490 Vaduz"]);
    expect(addressFrom("Ubicación no indicada", "Wir freuen uns auf dich")).toBeNull();
  });
  it("the letter carries the address and the document block never prints «Ubicación no indicada»", async () => {
    const { recipientLines } = await import("@/lib/documents/style");
    const letter = buildLetter(buildApplicationCv(source("de", german)).cv, { position: "Supporter", company: "Digitec Galaxus AG", location: "Pfingstweidstrasse 60b, 8005 Zürich" }, [], "de");
    expect(letter.recipient).toEqual(["Pfingstweidstrasse 60b", "CH-8005 Zürich"]);
    expect(recipientLines("de", { company: "Digitec Galaxus AG", location: "x" }, letter.recipient)).toEqual(["Digitec Galaxus AG", "Pfingstweidstrasse 60b", "CH-8005 Zürich"]);
    expect(recipientLines("de", { company: "Digitec Galaxus AG", location: "Ubicación no indicada" })).toEqual(["Digitec Galaxus AG"]);
  });
  it("addresses the employer's office, not the workplace, when both are known", () => {
    const letter = buildLetter(buildApplicationCv(source("de", german)).cv, { position: "IT Supporter", company: "Oniko AG", location: "Basel", companyAddress: "Tägerhardstrasse 119a, 5430 Wettingen" }, [], "de");
    expect(letter.recipient).toEqual(["Tägerhardstrasse 119a", "CH-5430 Wettingen"]);
  });
});

describe("buildLetter — project engagements", () => {
  const committed = { seeksPermanent: true, openToTravel: true, openToRelocation: true, openToOnCall: true, flexibleHours: true, dailyLanguageId: null };
  it("offers the fixed-term engagement the ad describes instead of a permanent position", () => {
    const cv = buildApplicationCv(source("de", german)).cv;
    const letter = buildLetter(cv, { position: "2nd Level Support Engineer M365", company: "Hirex GmbH", location: "Basel, BS", summary: "CHF 40 - CHF 55 an hour. Im Rahmen eines 12-monatigen Projekts …" }, ["Microsoft 365"], "de", null, committed);
    const text = letter.paragraphs.join("\n");
    expect(text).toContain("Für einen Projekteinsatz von 12 Monaten bin ich offen und kann sofort starten.");
    expect(text).not.toContain("Festanstellung");
    expect(letter.paragraphs[0]).toContain("bei Hirex GmbH");
  });
  it("keeps the permanent-position paragraph for an ordinary vacancy", () => {
    expect(projectEngagement("Festanstellung 80–100 %, unbefristet")).toBeNull();
    expect(projectEngagement("Projekt für 6 Monate")).toEqual({ months: 6 });
    expect(projectEngagement("CHF 40 an hour")).toEqual({ months: null });
  });
});

describe("forEngagement and language competencies", () => {
  it("drops the sought contract type from the CV header for a project posting only", () => {
    const cv = buildApplicationCv(source("de", german)).cv;
    const withAvailability = { ...cv, person: { ...cv.person, availability: "Sofort verfügbar · Gesucht: Festanstellung 80–100 %" } };
    expect(forEngagement(withAvailability, "Projekt für 12 Monate, CHF 50 an hour").person.availability).toBe("Sofort verfügbar");
    expect(forEngagement(withAvailability, "Festanstellung, unbefristet").person.availability).toBe("Sofort verfügbar · Gesucht: Festanstellung 80–100 %");
  });
  it("never lists a language competency among the fields of practice", () => {
    const cv = buildApplicationCv(source("de", german)).cv;
    const multilingual = { ...cv, competencies: [...cv.competencies, "Dreisprachiger Support – DE / EN / ES"] };
    const letter = buildLetter(multilingual, { position: "IT Support", company: "X AG", location: "Basel", summary: "Support auf Deutsch und Englisch, dreisprachiger Support" }, [], "de");
    expect(letter.paragraphs.join(" ")).not.toContain("Dreisprachiger Support mit");
  });
});
