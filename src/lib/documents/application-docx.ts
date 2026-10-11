import "server-only";
import { AlignmentType, BorderStyle, Document, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import type { ApplicationCv } from "@/lib/domain/applications/cv-builder";
import type { Letter } from "@/lib/domain/applications/letter";
import type { Photo } from "./photo";
import { COLORS, letterDate } from "./style";

const hex = (color: string) => color.replace("#", "");
const NAVY = hex(COLORS.navy), NAVY_DARK = hex(COLORS.navyDark), PALE = hex(COLORS.pale), TEXT = hex(COLORS.text), MUTED = hex(COLORS.muted), ACCENT = hex(COLORS.accent);
const FONT = "Arial";
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } as const;
const borders = { top: none, bottom: none, left: none, right: none };
const A4 = { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } };

const run = (text: string, options: { bold?: boolean; size?: number; color?: string; italics?: boolean } = {}) =>
  new TextRun({ text, font: FONT, size: options.size ?? 18, color: options.color ?? TEXT, bold: options.bold, italics: options.italics });
const bar = (label: string) => new Paragraph({ shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY }, spacing: { before: 220, after: 120 }, children: [run(label.toUpperCase(), { bold: true, color: "FFFFFF" })] });
const bullet = (text: string) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [run(text)] });
const line = (title: string, detail: string) => new Paragraph({ spacing: { after: 60 }, children: [run(title, { bold: true, color: "0f172a" }), ...(detail ? [run(`  —  ${detail}`, { size: 16, color: MUTED })] : [])] });

/** Same layout as the portfolio CV (band with photo, section bars, knowledge table, language tiles). */
export async function renderApplicationCvDocx(cv: ApplicationCv, photo: Photo | null) {
  const { person, labels } = cv;
  const header = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: [
      new TableCell({ borders, width: { size: 80, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY_DARK }, margins: { top: 160, bottom: 160, left: 220, right: 120 }, children: [
        new Paragraph({ spacing: { after: 40 }, children: [run(person.name, { bold: true, size: 40, color: "FFFFFF" })] }),
        ...(person.title ? [new Paragraph({ spacing: { after: 40 }, children: [run(person.title.toUpperCase(), { bold: true, size: 20, color: "E3F1F8" })] })] : []),
        ...(person.subtitle ? [new Paragraph({ spacing: { after: 80 }, children: [run(person.subtitle, { size: 17, color: "CFE6F1" })] })] : []),
        new Paragraph({ spacing: { after: 40 }, children: [run(person.contact.join("  ·  "), { size: 15, color: "F2F8FB" })] }),
        ...(person.availability ? [new Paragraph({ children: [run(person.availability, { bold: true, size: 15, color: "FFFFFF" })] })] : []),
      ] }),
      new TableCell({ borders, width: { size: 20, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY_DARK }, margins: { top: 120, bottom: 120, left: 60, right: 160 }, children: [
        new Paragraph({ alignment: AlignmentType.RIGHT, children: photo ? [new ImageRun({ type: photo.type, data: photo.data, transformation: { width: 96, height: 102 } })] : [] }),
      ] }),
    ] })],
  });
  const knowledge = cv.knowledge.length ? [bar(labels.knowledge), new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: cv.knowledge.map((k) => new TableRow({ children: [
      new TableCell({ borders, width: { size: 28, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, color: "auto", fill: PALE }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: [new Paragraph({ children: [run(k.area, { bold: true, size: 16, color: NAVY })] })] }),
      new TableCell({ borders, width: { size: 72, type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 120, right: 0 }, children: [new Paragraph({ children: [run(k.items.join(" · "), { size: 17 })] })] }),
    ] })),
  })] : [];
  const languages = cv.languages.length ? [bar(labels.languages), new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: cv.languages.map((lang) => new TableCell({ borders, width: { size: 100 / cv.languages.length, type: WidthType.PERCENTAGE }, margins: { top: 0, bottom: 0, left: 60, right: 60 }, children: [
      new Paragraph({ alignment: AlignmentType.CENTER, shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY }, children: [run(lang.name, { bold: true, size: 17, color: "FFFFFF" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "d6e4f5" } }, children: [run(lang.level, { size: 16 })] }),
    ] })) })],
  })] : [];
  const doc = new Document({
    creator: person.name, title: `${person.name} — CV`,
    sections: [{ properties: { page: A4 }, children: [
      header,
      new Paragraph({ spacing: { after: 80 }, children: [] }),
      ...(person.summary ? [bar(labels.profile), new Paragraph({ spacing: { after: 160 }, children: [run(person.summary)] })] : []),
      ...(cv.competencies.length ? [bar(labels.competencies), ...cv.competencies.map(bullet)] : []),
      ...(cv.experience.length ? [bar(labels.experience)] : []),
      ...cv.experience.flatMap((e) => [
        new Paragraph({ spacing: { before: 100, after: 20 }, keepNext: true, children: [run(e.title, { bold: true, size: 20, color: "0f172a" }), run(`    ${e.period}`, { size: 16, color: MUTED })] }),
        new Paragraph({ spacing: { after: 60 }, keepNext: true, children: [run([e.company, e.location].filter(Boolean).join(" · "), { bold: true, size: 17, color: ACCENT })] }),
        ...e.bullets.map(bullet),
      ]),
      ...knowledge,
      ...(cv.certifications.length ? [bar(labels.certifications), ...cv.certifications.map((c) => line(c.title, c.detail))] : []),
      ...(cv.education.length ? [bar(labels.education), ...cv.education.map((e) => line(e.title, e.detail))] : []),
      ...languages,
      ...(person.footer.length ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 260 }, border: { top: { style: BorderStyle.SINGLE, size: 4, color: "e2e8f0" } }, children: [run(person.footer.join(" · "), { size: 15, color: MUTED })] })] : []),
    ] }],
  });
  return Packer.toBuffer(doc);
}

export async function renderLetterDocx(letter: Letter, cv: ApplicationCv, job: { company: string | null; location: string | null }, photo: Photo | null = null) {
  const p = (text: string, options: Parameters<typeof run>[1] = {}, after = 200) =>
    new Paragraph({ spacing: { after }, children: text.split("\n").flatMap((part, i) => (i === 0 ? [run(part, { size: 21, ...options })] : [new TextRun({ break: 1 }), run(part, { size: 21, ...options })])) });
  const doc = new Document({
    creator: cv.person.name, title: letter.subject,
    sections: [{ properties: { page: { ...A4, margin: { top: 960, bottom: 960, left: 1160, right: 1160 } } }, children: [
      // Sender block with the profile photo on the right, as on the CV.
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [new TableRow({ children: [
          new TableCell({ borders, width: { size: 82, type: WidthType.PERCENTAGE }, children: [
            p(cv.person.name, { bold: true, size: 26, color: NAVY_DARK }, 40),
            ...(cv.person.title ? [p(cv.person.title, { size: 19, color: MUTED }, 20)] : []),
            p(cv.person.contact.join("  ·  "), { size: 18, color: MUTED }, 0),
          ] }),
          new TableCell({ borders, width: { size: 18, type: WidthType.PERCENTAGE }, children: [
            new Paragraph({ alignment: AlignmentType.RIGHT, children: photo ? [new ImageRun({ type: photo.type, data: photo.data, transformation: { width: 80, height: 85 } })] : [] }),
          ] }),
        ] })],
      }),
      new Paragraph({ spacing: { after: 360 }, children: [] }),
      ...(job.company ? [p(job.company, {}, 0)] : []),
      ...(job.location ? [p(job.location, {}, 0)] : []),
      new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 400, after: 400 }, children: [run(letterDate(cv.locale, cv.person.contact[0] ?? ""), { size: 21 })] }),
      p(letter.subject, { bold: true }, 320),
      p(`${letter.salutation}${cv.locale === "de" ? "," : ""}`),
      ...letter.paragraphs.map((text) => p(text)),
      p(letter.closing, {}, 480),
      p(letter.signature, { bold: true }),
    ] }],
  });
  return Packer.toBuffer(doc);
}
