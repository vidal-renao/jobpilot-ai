import { describe, it, expect } from "vitest";
import { detectJobLanguage, documentLocaleFor } from "./language";
import { buildApplicationCv, type CvSource } from "./cv-builder";
import { buildLetter, cleanPosition, mostRelevantExperience } from "./letter";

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
  });
  it("cleans gender markers and workload from the position", () => {
    expect(cleanPosition("ICT Supporter (m/w/d) 80-100%")).toBe("ICT Supporter");
    expect(cleanPosition("Technicien (H/F) – 100%")).toBe("Technicien");
    expect(cleanPosition("IT Business Partner")).toBe("IT Business Partner");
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
  it("cites the most relevant experience truthfully (not 'most recently' for an older role) and only literal skills", () => {
    const { cv } = buildApplicationCv(source("de", german));
    expect(mostRelevantExperience(cv, ["Microsoft 365", "VLAN"])?.company).toBe("Lutelco");
    const letter = buildLetter(cv, { position: "ICT Supporter (m/w/d)", company: "Muster AG", location: "Basel" }, ["Microsoft 365", "VLAN"], "de");
    expect(letter.subject).toBe("Bewerbung als ICT Supporter");
    expect(letter.paragraphs[0]).toContain("bei Muster AG");
    expect(letter.paragraphs[1]).toMatch(/^Besonders relevant ist meine Erfahrung als IT-Support Spezialist bei Lutelco\. Einige Beispiele aus dieser Tätigkeit:\n– Betreute 500\+ Benutzer/);
    expect(letter.paragraphs.join(" ")).not.toContain("Zuletzt");
    expect(letter.paragraphs[2]).toBe("Für diese Aufgabe bringe ich insbesondere Erfahrung mit Microsoft 365 und VLAN mit.");
    expect(letter.paragraphs.at(-1)).toMatch(/^Sofort verfügbar\. /);
    expect(letter.closing).toBe("Freundliche Grüsse");
  });

  it("phrases the latest freelance role as such and omits company and skills when unknown", () => {
    const { cv } = buildApplicationCv(source("de", german));
    const letter = buildLetter(cv, { position: "Supporter", company: "Company not specified", location: null }, [], "de");
    expect(letter.paragraphs[0]).not.toContain("Company not specified");
    expect(letter.paragraphs[1]).toMatch(/^Derzeit arbeite ich selbstständig als IT & KI Solutions Engineer\./);
    expect(letter.paragraphs.some((p) => p.startsWith("Für diese Aufgabe"))).toBe(false);
    const en = buildLetter(buildApplicationCv(source("en")).cv, { position: "IT Support", company: "Acme", location: null }, ["VLAN"], "en");
    expect(en.salutation).toBe("Dear Hiring Team,");
    expect(en.paragraphs[2]).toBe("For this role I bring hands-on experience with VLAN.");
  });
});
