import { describe, it, expect } from "vitest";
import { buildApplicationCv, type ApplicationCv } from "./cv-builder";
import { buildLetter } from "./letter";
import { focusCv, jobFocus } from "./relevance";
import {
  adSectors, availabilityFor, contractTerms, languageRequirements, languageWarnings, statesSector, unscoredGaps,
} from "./posting-requirements";

const P = "11111111-1111-4111-8111-111111111111";
const all = { seeksPermanent: true, openToTravel: false, openToRelocation: false, openToOnCall: false, flexibleHours: false, dailyLanguageId: null };

/** English CV as the portfolio states it: own projects, a service-desk role at a bank, an earlier support role. */
function englishCv(): ApplicationCv {
  return buildApplicationCv({
    locale: "en",
    person: { fullName: "Vidal Reñao Lopelo", headline: null, summary: null, location: "Basel", phone: null, contactEmail: "v@example.com", linkedinUrl: null, portfolioUrl: null, githubUrl: null, photoUrl: null },
    profile: { id: P, targetRole: "IT Support", summary: "Resumen" },
    work: [
      { id: "w1", title: "Proyectos IT propios", company: "", location: "Suiza", periodLabel: "2025 – Actualidad", startDate: null, endDate: null, description: null, achievements: ["Helpdesk"] },
      { id: "w2", title: "Soporte", company: "Lutelco Instalaciones SL", location: "Zaragoza", periodLabel: "2021 – 2023", startDate: null, endDate: null, description: null, achievements: ["a", "b"] },
      { id: "w3", title: "Help Desk", company: "Nationale Nederlanden Bank", location: "Zaragoza", periodLabel: "2019 – 2021", startDate: null, endDate: null, description: null, achievements: ["c"] },
    ],
    education: [], certifications: [], skills: [],
    languages: [
      { id: "l1", languageName: "Alemán", proficiency: "B2" },
      { id: "l2", languageName: "Italiano", proficiency: "passive" },
      { id: "l3", languageName: "Portugués", proficiency: "passive" },
    ],
    selected: { work: ["w1", "w2", "w3"], education: [], certifications: [], skills: [], languages: ["l1", "l2", "l3"] },
    translations: new Map<string, Record<string, unknown>>([
      [P, { target_role: "IT Support", availability: "Available now · Seeking a permanent position (80–100 %)", competencies: ["Trilingual support – DE / EN / ES", "IT service desk – 1st/2nd level, phone and written"] }],
      ["w1", { title: "Own IT projects", company: "", period: "2025 – Present", achievements: ["Building helpdesk and workflow systems with SLA-aligned processes"] }],
      ["w2", { title: "Technical Support Specialist", company: "Lutelco Instalaciones SL", period: "2021 – July 2023", achievements: ["Supported 500+ users with Windows, Microsoft 365 and printers; tickets tracked in Jira", "Administered users in Active Directory"] }],
      ["w3", { title: "Help Desk Support Specialist", company: "Nationale Nederlanden Bank", period: "Jun 2019 – Jan 2021", achievements: ["Kept SLA compliance above 95% on the 1st-level service desk in ServiceNow"] }],
      ["l1", { language_name: "German", level: "B2 — used daily at work and in everyday life" }],
      ["l2", { language_name: "Italian", level: "Passive understanding (via Spanish)" }],
      ["l3", { language_name: "Portuguese", level: "Passive understanding (via Spanish)" }],
    ]),
    profileBase: null,
  }).cv;
}

describe("contract type", () => {
  it("detects fixed-term and part-time ads, never 'unbefristet'", () => {
    expect(contractTerms("Die Stelle ist auf 12 Monate befristet.").temporary).toBe("befristet");
    expect(contractTerms("Temporary position for one year").temporary).not.toBeNull();
    expect(contractTerms("Wir bieten eine unbefristete Anstellung.").temporary).toBeNull();
    expect(contractTerms("Pensum 60%", null).partTime).toBe("60%");
    expect(contractTerms("Pensum 80-100%", null).partTime).toBeNull();
    expect(contractTerms("", "40-60%").partTime).toBe("40-60%");
  });

  it("drops only the permanent / percentage segment of the portfolio's availability, whole", () => {
    const line = "Sofort verfügbar · Gesucht: Festanstellung 80–100 %";
    expect(availabilityFor(line, { temporary: "befristet", partTime: null })).toBe("Sofort verfügbar");
    expect(availabilityFor(line, { temporary: null, partTime: null })).toBe(line);
  });

  it("a fixed-term or part-time letter has no permanent-position paragraph", () => {
    const cv = englishCv();
    const job = { id: "j", position: "IT Supporter", company: "Muster AG", location: "Basel", summary: "Service desk." };
    expect(buildLetter(cv, job, [], "en", null, all).paragraphs.join("\n")).toContain("permanent position");
    const temp = buildLetter(cv, { ...job, contract: { temporary: "befristet", partTime: null } }, [], "en", null, all).paragraphs.join("\n");
    const part = buildLetter(cv, { ...job, contract: { temporary: null, partTime: "60%" } }, [], "en", null, all).paragraphs.join("\n");
    expect(temp).not.toMatch(/permanent/);
    expect(part).not.toMatch(/permanent/);
  });
});

describe("language requirements", () => {
  it("reads the language and level the ad states, required or optional", () => {
    const reqs = languageRequirements("Very good German skills (C1). Italian B2 required. French is an advantage (B1).");
    expect(reqs).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: "de", level: 5, optional: false }),
      expect.objectContaining({ key: "it", level: 4, optional: false }),
      expect.objectContaining({ key: "fr", level: 3, optional: true }),
    ]));
    expect(languageRequirements("Our German-speaking team in Basel")).toEqual([]);
  });

  it("warns when the portfolio does not reach the level, quoting the portfolio's own wording", () => {
    const cv = englishCv();
    const warnings = languageWarnings(languageRequirements("Italian B2 required. German B2."), cv.languages);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("Italiano B2");
    expect(warnings[0]).toContain("Passive understanding (via Spanish)");
    expect(languageWarnings(languageRequirements("Deutsch fliessend in Wort und Schrift."), cv.languages)[0]).toContain("Alemán C1 (fluido)");
  });

  it("the letter states passive languages exactly as the portfolio does, never 'well'", () => {
    const cv = englishCv();
    const text = buildLetter(cv, { id: "j", position: "IT Supporter", company: "Muster AG", location: "Lugano", summary: "Italian B2 required." }, [], "en", null, all).paragraphs.join("\n");
    expect(text).not.toMatch(/understand .* well/);
    expect(text).toContain("Italian and Portuguese: Passive understanding (via Spanish).");
  });
});

describe("casing inside sentences", () => {
  it("cites portfolio competencies whole after a colon and keeps detector nouns lower case", () => {
    const cv = englishCv();
    const job = { id: "j", position: "Service Desk Agent", company: "Muster AG", location: "Basel", summary: "Trilingual service desk support for Windows clients, peripherals and printers.", skills: ["Windows clients", "Peripherals", "Printers"] };
    const text = buildLetter(cv, job, ["Windows clients", "Peripherals", "Printers"], "en", null, all).paragraphs.join("\n");
    expect(text).toContain("Windows clients, peripherals and printers");
    expect(text).not.toMatch(/experience in Trilingual/);
    // Portfolio headline quoted whole after a colon (language competencies have their own paragraph).
    expect(text).toMatch(/hands-on experience in (?:this area|these areas): IT service desk/);
  });
});

describe("role family", () => {
  it("a Service Desk Agent is a support role, an AI agent role is AI", () => {
    expect(jobFocus("Service Desk Agent", [], "IT Support").family).toBe("systems");
    expect(jobFocus("AI Agent Developer", [], "IT Support").family).toBe("ai");
  });
});

describe("environment named by the ad", () => {
  it("detects the sector and the role that states it literally", () => {
    expect(adSectors("Für eine Privatbank in Zürich suchen wir …")).toEqual(["finance"]);
    expect(statesSector("Nationale Nederlanden Bank Help Desk", ["finance"])).toBe(true);
    expect(statesSector("Lutelco Instalaciones SL", ["finance"])).toBe(false);
  });

  it("the letter cites the banking role besides the best-matching one, and the CV keeps it", () => {
    const cv = englishCv();
    const job = { id: "j", position: "IT Supporter", company: "Muster Bank AG", location: "Basel", summary: "Support for our banking environment: Windows, Microsoft 365, printers and Jira.", skills: ["Windows", "Microsoft 365", "Jira"] };
    const focus = jobFocus(job.position, job.skills, cv.person.title, job.summary);
    expect(focusCv(cv, focus).cv.experience.map((e) => e.company)).toContain("Nationale Nederlanden Bank");
    const text = buildLetter(cv, job, ["Windows", "Microsoft 365", "Jira"], "en", null, all).paragraphs[1];
    expect(text).toContain("Lutelco Instalaciones SL");
    expect(text).toContain("Nationale Nederlanden Bank");
  });
});

describe("tools the matcher does not score", () => {
  it("are reported only when the profile does not mention them", () => {
    const ad = "Client deployment with MDT and USMT, imaging, IT asset management and antivirus. Microsoft Intune.";
    expect(unscoredGaps(ad, "Supported users with Intune")).toEqual(["Imaging / OS-Deployment", "MDT", "USMT", "Asset Management / CMDB", "Antivirus / Endpoint Protection"]);
    expect(unscoredGaps("Experience with Veeam backups", "Ran Veeam backups")).toEqual([]);
  });
});
