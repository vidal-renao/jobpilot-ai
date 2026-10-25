import { describe, it, expect } from "vitest";
import { focusCv, jobFocus, presentForPermanent } from "./relevance";
import { distanceKm, placeOf, workModeOf, workloadMax } from "@/lib/catalogue/places";
import type { ApplicationCv } from "./cv-builder";

const cv = (): ApplicationCv => ({
  version: 2, profileId: "11111111-1111-4111-8111-111111111111", locale: "de",
  person: { name: "V", title: "IT-Support & Systemtechnik", subtitle: "", contact: [], summary: "", photoUrl: null, availability: null, footer: [] },
  labels: { profile: "", competencies: "", experience: "", knowledge: "", certifications: "", education: "", languages: "" },
  competencies: ["ITIL – Incident, Request", "Websites & Apps — Next.js, React", "Dreisprachig – DE / EN / ES"],
  experience: [
    { sourceId: "free", title: "IT & KI Solutions Engineer", company: "Selbstständig", location: "", period: "2025 – Heute", bullets: ["Betreibe cloudbasierte Plattformen", "Setze Helpdesk-Systeme mit SLA um", "Aktives Produktionsportfolio: Ticket System, MatchPoint AI"] },
    { sourceId: "servo", title: "Temporäreinsätze ausserhalb der IT", company: "Servo", location: "", period: "Seit Juli 2023", bullets: ["Einsätze in Logistik und Produktion"] },
    { sourceId: "lut", title: "IT-Support Spezialist", company: "Lutelco", location: "", period: "2021 – 2023", bullets: ["Betreute 500+ Benutzer mit Microsoft 365", "Netzwerk-Troubleshooting (VLAN, VPN)"] },
    { sourceId: "deli", title: "Koch", company: "Restaurant", location: "", period: "2008 – 2009", bullets: ["Menüplanung"] },
  ],
  knowledge: [{ area: "Frontend", items: ["Next.js 16", "React 19"] }, { area: "Netzwerk", items: ["VLAN", "VPN", "Firewall"] }],
  certifications: [{ sourceId: "c1", title: "KI-Agenten-Programmierung", detail: "BIG School" }, { sourceId: "c2", title: "CCNA-Kurse", detail: "Cisco" }],
  education: [{ sourceId: "e", title: "ASIR", detail: "" }],
  languages: [{ sourceId: "l", name: "Deutsch", level: "B2" }],
});

describe("focusCv", () => {
  it("systems job: relevant roles with relevant achievements, recent non-IT condensed, old unrelated left out", () => {
    const { cv: out, omitted } = focusCv(cv(), jobFocus("ICT Supporter (m/w/d)", ["Microsoft 365"], ""), new Date("2026-10-11"));
    expect(out.experience.map((e) => [e.sourceId, e.bullets.length])).toEqual([["free", 2], ["servo", 1], ["lut", 2]]);
    expect(out.experience[0].bullets).toEqual(["Setze Helpdesk-Systeme mit SLA um", "Aktives Produktionsportfolio: Ticket System, MatchPoint AI"]);
    expect(out.knowledge).toEqual([{ area: "Netzwerk", items: ["VLAN", "VPN", "Firewall"] }]);
    expect(out.certifications.map((c) => c.sourceId)).toEqual(["c2"]);
    expect(out.competencies).toEqual(["ITIL – Incident, Request"]);
    expect(out.education).toHaveLength(1);
    expect(out.languages).toHaveLength(1);
    expect(omitted).toEqual(["Koch · Restaurant", "Frontend", "KI-Agenten-Programmierung"]);
  });

  it("software job keeps other IT roles as one line and drops systems skills", () => {
    const { cv: out } = focusCv(cv(), jobFocus("Senior Frontend Engineer - React", ["React"], ""), new Date("2026-10-11"));
    expect(out.experience.find((e) => e.sourceId === "lut")?.bullets).toEqual([]);
    expect(out.experience[0].bullets).toEqual(["Betreibe cloudbasierte Plattformen", "Aktives Produktionsportfolio: Ticket System, MatchPoint AI"]);
    expect(out.knowledge.map((k) => k.area)).toEqual(["Frontend"]);
    expect(out.certifications.map((c) => c.sourceId)).toEqual(["c1"]);
  });

  it("AI job: AI family from title or ad skills; no network/Windows content, older IT roles left out", () => {
    expect(jobFocus("AI Engineer", [], "").family).toBe("ai");
    expect(jobFocus("Software Engineer", ["LLM", "Python"], "").family).toBe("ai");
    expect(jobFocus("Software Engineer", ["React"], "").family).toBe("software");
    const base = cv();
    base.person.subtitle = "Webentwicklung · KI · Systemadministration";
    base.person.summary = "Fullstack-Entwickler mit Sitz in Basel. Ich baue Apps und KI-Automatisierung für Unternehmen —Praxen und Läden— und kümmere mich um Windows Server, Active Directory und Netzwerke. Netzwerke und Windows-Administration sind mein Alltag. Dreisprachig.";
    const { cv: out, omitted } = focusCv(base, jobFocus("AI Engineer", ["Python"], ""), new Date("2026-10-11"));
    expect(out.person.subtitle).toBe("Webentwicklung · KI");
    expect(out.person.summary).toBe("Fullstack-Entwickler mit Sitz in Basel. Ich baue Apps und KI-Automatisierung für Unternehmen — Praxen und Läden. Dreisprachig.");
    expect(out.experience.map((e) => [e.sourceId, e.bullets.length])).toEqual([["free", 2], ["servo", 1], ["lut", 0]]);
    expect(out.knowledge.map((k) => k.area)).toEqual(["Frontend"]);
    expect(out.certifications.map((c) => c.sourceId)).toEqual(["c1"]);
    expect(JSON.stringify(out)).not.toMatch(/VLAN|VPN|Netzwerk-Troubleshooting|CCNA|Windows/);
    expect(omitted).toContain("Koch · Restaurant");
  });

  it("systems job keeps the summary intact (a dropped first clause would leave a fragment)", () => {
    const base = cv();
    base.person.summary = "Ich baue Apps —für Praxen— und kümmere mich um Windows Server und Netzwerke.";
    expect(focusCv(base, jobFocus("ICT Supporter", [], ""), new Date("2026-10-11")).cv.person.summary).toBe(base.person.summary);
  });

  it("non-IT or unknown role: nothing is removed", () => {
    expect(focusCv(cv(), jobFocus("Lagermitarbeiter", [], "Koch"), new Date("2026-10-11")).cv).toEqual(cv());
  });
});

describe("precise CV for the posting", () => {
  const ad = "Servicedesk: Anliegen per Telefon und Ticketing, Support vor Ort, Windows, macOS, Microsoft 365, Netzwerk";
  const base = (): ApplicationCv => ({
    ...cv(),
    person: { ...cv().person, contact: ["Basel", "+41 77", "github.com/vidal"], availability: "Sofort verfügbar" },
    experience: [
      ...cv().experience.filter((e) => e.sourceId !== "deli"),
      { sourceId: "web", title: "Web-Entwickler & Anwendungssupport", company: "Agentur", location: "", period: "2016 – 2017", bullets: ["Entwicklung von Webanwendungen", "Technischer Support"] },
      { sourceId: "voda", title: "Glasfaser- & Rechenzentrumstechniker", company: "Vodafone", location: "", period: "2010 – 2012", bullets: ["Rack-Installation und Netzwerkinfrastrukturwartung"] },
    ],
    knowledge: [
      { area: "IT-Service-Management", items: ["ServiceNow", "Jira"] },
      { area: "Client & Arbeitsplatz", items: ["Windows 10/11", "macOS"] },
      { area: "Systeme", items: ["Active Directory", "Microsoft 365"] },
      { area: "Microsoft 365 & E-Mail", items: ["Microsoft 365", "Exchange/Outlook"] },
      { area: "Netzwerk", items: ["VLAN"] },
      { area: "Netzwerk", items: ["Firewall"] },
    ],
    languages: [{ sourceId: "de", name: "Deutsch", level: "B2" }, { sourceId: "it", name: "Italienisch", level: "Passives Verständnis" }],
  });

  it("drops old roles and roles of another field unless the ad names their skills; merges and orders knowledge", () => {
    const { cv: out, omitted } = focusCv(base(), jobFocus("Mitarbeiter Servicedesk", ["Windows 10", "macOS"], "", ad), new Date("2026-10-25"));
    expect(out.experience.map((e) => e.sourceId)).toEqual(["free", "servo", "lut"]);
    expect(omitted).toEqual(expect.arrayContaining(["Web-Entwickler & Anwendungssupport · Agentur", "Glasfaser- & Rechenzentrumstechniker · Vodafone"]));
    // Same area once, no repeated item, groups the ad talks about first.
    expect(out.knowledge.filter((k) => k.area === "Netzwerk")).toEqual([{ area: "Netzwerk", items: ["VLAN", "Firewall"] }]);
    expect(out.knowledge.flatMap((k) => k.items).filter((item) => item === "Microsoft 365")).toHaveLength(1);
    expect(out.knowledge[0].area).toBe("Client & Arbeitsplatz");
    // Passive languages only when the ad names them; GitHub only for development roles.
    expect(out.languages.map((l) => l.name)).toEqual(["Deutsch"]);
    expect(out.person.contact).toEqual(["Basel", "+41 77"]);
    expect(focusCv(base(), jobFocus("Servicedesk", [], "", `${ad}. Italienisch von Vorteil`), new Date("2026-10-25")).cv.languages).toHaveLength(2);
  });

  it("seeking a permanent position: role, availability and bullets verbatim from the portfolio; the product list is left out whole", () => {
    const focus = jobFocus("Mitarbeiter Servicedesk", [], "", ad);
    const focused = focusCv(base(), focus, new Date("2026-10-25")).cv;
    const out = presentForPermanent(focused, focus);
    expect(out.experience[0].title).toBe(focused.experience[0].title);
    expect(out.experience[0].company).toBe(focused.experience[0].company);
    expect(out.experience[0].bullets).toEqual(["Setze Helpdesk-Systeme mit SLA um"]);
    // The portfolio's own-projects role has a title and no employer: still recognised as own work.
    const titled = { ...focused, experience: [{ ...focused.experience[0], title: "Eigene IT-Projekte", company: "" }, ...focused.experience.slice(1)] };
    expect(presentForPermanent(titled, focus).experience[0]).toEqual({ ...titled.experience[0], bullets: ["Setze Helpdesk-Systeme mit SLA um"] });
    expect(out.person.availability).toBe(focused.person.availability);
    const web = jobFocus("Full-Stack Developer", ["TypeScript"], "", "Next.js TypeScript");
    expect(presentForPermanent(focused, web)).toBe(focused);
  });
});

describe("places", () => {
  it("resolves towns, aliases and canton fallbacks; remote stays unknown", () => {
    expect(placeOf("Zürich, ZH")?.name).toBe("Zürich");
    expect(placeOf("Raum Zürich")?.name).toBe("Zürich");
    expect(placeOf("Stein AG, AG")?.name).toBe("Stein AG");
    expect(placeOf("Eschen, Liechtenstein")?.name).toBe("Eschen");
    expect(placeOf("Kleindorf, GR")?.name).toBe("Chur");
    expect(placeOf("Home based - EMEA")).toBeNull();
    expect(placeOf("Bangalore, India")).toBeNull();
  });
  it("computes approximate distances and reads work mode and workload", () => {
    const basel = placeOf("Basel")!, chur = placeOf("Chur")!, zurich = placeOf("Zürich")!;
    expect(distanceKm(basel, zurich)).toBeGreaterThan(70);
    expect(distanceKm(basel, zurich)).toBeLessThan(80);
    expect(distanceKm(chur, placeOf("Vaduz")!)).toBeLessThan(40);
    expect(workModeOf("Remote, Germany")).toBe("remote");
    expect(workModeOf("Basel, BS", "Hybrid")).toBe("hybrid");
    expect(workModeOf("Basel, BS")).toBe("onsite");
    expect(workloadMax("80-100%")).toBe(100);
    expect(workloadMax("60%")).toBe(60);
    expect(workloadMax(null)).toBeNull();
  });
});
