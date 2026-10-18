import "server-only";
import { AlignmentType, BorderStyle, Document, Footer, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import type { ApplicationCv } from "@/lib/domain/applications/cv-builder";
import type { Letter } from "@/lib/domain/applications/letter";
import type { Photo } from "./photo";
import { COLORS, letterDate, recipientLines, type LetterRecipient } from "./style";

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

export async function renderLetterDocx(letter: Letter, cv: ApplicationCv, job: LetterRecipient, photo: Photo | null = null) {
  const p = (text: string, options: Parameters<typeof run>[1] = {}, after = 200, alignment: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.JUSTIFIED) =>
    new Paragraph({ alignment, spacing: { after, line: 300 }, children: text.split("\n").flatMap((part, i) => (i === 0 ? [run(part, { size: 21, ...options })] : [new TextRun({ break: 1 }), run(part, { size: 21, ...options })])) });
  const recipient = recipientLines(cv.locale, job, letter.recipient);
  const band = { type: ShadingType.CLEAR, color: "auto", fill: NAVY_DARK } as const;
  // Letterhead: the CV's corporate band, edge to edge (negative indent cancels the page margin).
  const head = new Table({
    width: { size: 11906, type: WidthType.DXA }, indent: { size: -1160, type: WidthType.DXA }, columnWidths: [9306, 2600],
    rows: [new TableRow({ children: [
      new TableCell({ borders, width: { size: 9306, type: WidthType.DXA }, shading: band, margins: { top: 380, bottom: 340, left: 1160, right: 200 }, children: [
        new Paragraph({ spacing: { after: 60 }, children: [run(cv.person.name, { bold: true, size: 44, color: "FFFFFF" })] }),
        ...(cv.person.title ? [new Paragraph({ spacing: { after: 140 }, children: [run(cv.person.title.toUpperCase(), { bold: true, size: 18, color: "CFE6F1" })] })] : []),
        new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 12, color: "7FC3E0", space: 6 } }, spacing: { after: 0 }, children: [run(cv.person.contact.join("  ·  "), { size: 15, color: "F2F8FB" })] }),
      ] }),
      new TableCell({ borders, width: { size: 2600, type: WidthType.DXA }, shading: band, verticalAlign: "center", margins: { top: 240, bottom: 240, left: 100, right: 1160 }, children: [
        new Paragraph({ alignment: AlignmentType.RIGHT, children: photo ? [new ImageRun({ type: photo.type, data: photo.data, transformation: { width: 92, height: 100 } })] : [] }),
      ] }),
    ] })],
  });
  const meta = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: [
      new TableCell({ borders, width: { size: 60, type: WidthType.PERCENTAGE }, margins: { left: 0, right: 0 }, children: recipient.length ? recipient.map((line, i) => new Paragraph({ children: [run(line, { size: 20, bold: i === 0, color: i === 0 ? "0f172a" : TEXT })] })) : [new Paragraph({ children: [] })] }),
      new TableCell({ borders, width: { size: 40, type: WidthType.PERCENTAGE }, margins: { left: 0, right: 0 }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(letterDate(cv.locale, cv.person.contact[0] ?? ""), { size: 19, color: MUTED })] })] }),
    ] })],
  });
  const doc = new Document({
    creator: cv.person.name, title: letter.subject,
    sections: [{
      properties: { page: { ...A4, margin: { top: 0, bottom: 1100, left: 1160, right: 1160, footer: 500 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 4, color: "D6E4F5", space: 6 } }, children: [run([cv.person.name, ...cv.person.contact.slice(1)].join("  ·  "), { size: 15, color: MUTED })] })] }) },
      children: [
        head,
        new Paragraph({ shading: { type: ShadingType.CLEAR, color: "auto", fill: PALE }, indent: { left: -1160, right: -1160 }, spacing: { after: 480 }, children: [run(" ", { size: 6 })] }),
        meta,
        new Paragraph({ spacing: { after: 360 }, children: [] }),
        new Paragraph({ border: { left: { style: BorderStyle.SINGLE, size: 24, color: NAVY, space: 8 } }, spacing: { after: 320 }, children: [run(letter.subject, { bold: true, size: 24, color: NAVY })] }),
        p(`${letter.salutation}${cv.locale === "de" ? "," : ""}`, {}, 200, AlignmentType.LEFT),
        ...letter.paragraphs.map((text) => p(text, {}, 200, text.includes("\n") ? AlignmentType.LEFT : AlignmentType.JUSTIFIED)),
        p(letter.closing, {}, 520, AlignmentType.LEFT),
        p(letter.signature, { bold: true, color: "0f172a" }, 0, AlignmentType.LEFT),
        ...(cv.person.title ? [p(cv.person.title, { size: 18, color: MUTED }, 0, AlignmentType.LEFT)] : []),
      ],
    }],
  });
  return Packer.toBuffer(doc);
}
