import { describe, it, expect } from "vitest";
import { focusCv, jobFocus } from "./relevance";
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
    expect(out.experience.map((e) => [e.sourceId, e.bullets.length])).toEqual([["free", 2], ["servo", 0], ["lut", 2]]);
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

  it("non-IT or unknown role: nothing is removed", () => {
    expect(focusCv(cv(), jobFocus("Lagermitarbeiter", [], "Koch"), new Date("2026-10-11")).cv).toEqual(cv());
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
