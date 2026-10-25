// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readFileSync } from "node:fs";
import { letterDensity, renderLetterPdf } from "./application-pdf";
import type { ApplicationCv } from "@/lib/domain/applications/cv-builder";
import type { Letter } from "@/lib/domain/applications/letter";

const cv = {
  version: 2, profileId: "00000000-0000-4000-8000-000000000001", locale: "de",
  person: { name: "Vidal Reñao Lopelo", title: "IT-Support & Systemtechnik", subtitle: "", contact: ["Basel", "+41 77 000 00 00", "mail@example.com"], summary: "", photoUrl: null, availability: null, footer: [] },
  labels: {}, competencies: [], experience: [], knowledge: [], certifications: [], education: [], languages: [],
} as unknown as ApplicationCv;
const sentence = "Im Service Desk habe ich Incidents und Requests per Telefon und schriftlich bearbeitet und sauber dokumentiert. ";
const letterOf = (paragraphs: string[]): Letter => ({ subject: "Bewerbung als Mitarbeiter Servicedesk", salutation: "Sehr geehrte Damen und Herren", paragraphs, closing: "Freundliche Grüsse", signature: "Vidal Reñao Lopelo", recipient: ["Hofackerstrasse 75", "CH-4132 Muttenz"] });
const pages = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;

describe("renderLetterPdf", () => {
  // Weights around both thresholds and well above: the closing never moves to a second page.
  for (const [chars, bullets, expected] of [[1500, 0, "normal"], [1600, 4, "compact"], [1800, 4, "compact"], [2000, 4, "tight"], [2200, 6, "tight"], [2400, 6, "tight"]] as const) {
    it(`keeps a ${chars}-character letter with ${bullets} bullets on one page (${expected})`, async () => {
      const text = sentence.repeat(Math.ceil(chars / sentence.length)).slice(0, chars);
      const per = Math.floor(text.length / 6);
      const paragraphs = Array.from({ length: 6 }, (_, i) => text.slice(i * per, (i + 1) * per).trim());
      paragraphs[1] += Array.from({ length: bullets }, () => "\n– Betreute 500+ Benutzer an mehreren Standorten").join("");
      const letter = letterOf(paragraphs);
      expect(letterDensity(letter)).toBe(expected);
      expect(pages(Buffer.from(await renderLetterPdf(letter, cv, { company: "MDigital AG", location: "Muttenz" }, { data: readFileSync("public/icons/icon-192.png"), type: "png" })))).toBe(1);
    }, 30000);
  }
});
