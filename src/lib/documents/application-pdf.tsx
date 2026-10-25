import "server-only";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ApplicationCv } from "@/lib/domain/applications/cv-builder";
import type { Letter } from "@/lib/domain/applications/letter";
import type { Photo } from "./photo";
import { COLORS, letterDate, recipientLines, type LetterRecipient } from "./style";

// Whole words only: automatic hyphenation splits German compounds mid-word ("zu-verlässig").
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: { paddingVertical: 28, paddingHorizontal: 32, fontSize: 9, fontFamily: "Helvetica", color: COLORS.text, lineHeight: 1.35 },
  band: { flexDirection: "row", backgroundColor: COLORS.navyDark, padding: 12, marginBottom: 4 },
  bandText: { flexGrow: 1, flexShrink: 1, paddingRight: 10 },
  name: { fontSize: 20, lineHeight: 1.15, fontFamily: "Helvetica-Bold", color: "#FFFFFF", marginBottom: 5 },
  role: { fontSize: 10, lineHeight: 1.2, fontFamily: "Helvetica-Bold", color: "#E3F1F8", textTransform: "uppercase", marginBottom: 3 },
  specialties: { fontSize: 8.5, color: "#CFE6F1", marginBottom: 6 },
  contact: { fontSize: 7.8, color: "#F2F8FB", marginBottom: 3 },
  available: { fontSize: 7.8, fontFamily: "Helvetica-Bold", color: "#FFFFFF" },
  photo: { width: 70, height: 75, objectFit: "cover" },
  bar: { backgroundColor: COLORS.navy, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 9, textTransform: "uppercase", paddingVertical: 2.5, paddingHorizontal: 6, marginTop: 8, marginBottom: 4 },
  bullet: { flexDirection: "row", marginBottom: 1 },
  dot: { width: 9 },
  bulletText: { flexGrow: 1, flexShrink: 1 },
  roleTitle: { fontFamily: "Helvetica-Bold", fontSize: 10, color: "#0f172a" },
  period: { fontSize: 8, color: COLORS.muted },
  company: { fontFamily: "Helvetica-Bold", fontSize: 8.5, color: COLORS.accent, marginBottom: 2 },
  row: { flexDirection: "row", marginBottom: 1.5 },
  area: { width: "28%", backgroundColor: COLORS.pale, color: COLORS.navy, fontFamily: "Helvetica-Bold", fontSize: 8, padding: 2.5 },
  detail: { width: "72%", fontSize: 8.5, paddingVertical: 2.5, paddingLeft: 6 },
  langs: { flexDirection: "row", gap: 6 },
  lang: { flexGrow: 1, flexBasis: 0 },
  langName: { backgroundColor: COLORS.navy, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 8.5, textAlign: "center", paddingVertical: 2 },
  langLevel: { fontSize: 8, textAlign: "center", paddingVertical: 2, borderBottomWidth: 1, borderBottomColor: "#d6e4f5" },
  footer: { marginTop: 10, paddingTop: 5, borderTopWidth: 1, borderTopColor: "#e2e8f0", fontSize: 7.5, color: COLORS.muted, textAlign: "center" },
  pageNo: { position: "absolute", bottom: 16, right: 36, fontSize: 7, color: COLORS.muted },
});

const Bullet = ({ text }: { text: string }) => <View style={s.bullet} wrap={false}><Text style={s.dot}>•</Text><Text style={s.bulletText}>{text}</Text></View>;

export async function renderApplicationCvPdf(cv: ApplicationCv, photo: Photo | null) {
  const { person, labels } = cv;
  return renderToBuffer(
    <Document title={`${person.name} — CV`} author={person.name} language={cv.locale}>
      <Page size="A4" style={s.page}>
        <View style={s.band}>
          <View style={s.bandText}>
            <Text style={s.name}>{person.name}</Text>
            {person.title && <Text style={s.role}>{person.title}</Text>}
            {person.subtitle && <Text style={s.specialties}>{person.subtitle}</Text>}
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{person.contact.map((item) => <Text key={item} style={[s.contact, { marginRight: 12 }]}>{item}</Text>)}</View>
            {person.availability && <Text style={s.available}>{person.availability}</Text>}
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt prop */}
          {photo && <Image style={s.photo} src={{ data: photo.data, format: photo.type }} />}
        </View>

        {person.summary && <View><Text style={s.bar}>{labels.profile}</Text><Text>{person.summary}</Text></View>}
        {cv.competencies.length > 0 && <View><Text style={s.bar} minPresenceAhead={40}>{labels.competencies}</Text>{cv.competencies.map((c) => <Bullet key={c} text={c} />)}</View>}

        {cv.experience.length > 0 && <Text style={s.bar} minPresenceAhead={60}>{labels.experience}</Text>}
        {cv.experience.map((e) => (
          <View key={e.sourceId} style={{ marginBottom: 4 }} wrap={e.bullets.length > 6}>
            <Text><Text style={s.roleTitle}>{e.title}</Text><Text style={s.period}>{"    "}{e.period}</Text></Text>
            <Text style={s.company}>{[e.company, e.location].filter(Boolean).join(" · ")}</Text>
            {e.bullets.map((b, i) => <Bullet key={i} text={b} />)}
          </View>
        ))}

        {cv.knowledge.length > 0 && <View wrap={false}><Text style={s.bar}>{labels.knowledge}</Text>{cv.knowledge.map((k) => <View key={k.area} style={s.row}><Text style={s.area}>{k.area}</Text><Text style={s.detail}>{k.items.join(" · ")}</Text></View>)}</View>}
        {cv.certifications.length > 0 && <View wrap={false}><Text style={s.bar}>{labels.certifications}</Text>{cv.certifications.map((c) => <Text key={c.sourceId} style={{ marginBottom: 2 }}><Text style={{ fontFamily: "Helvetica-Bold" }}>{c.title}</Text>{c.detail ? <Text style={{ color: COLORS.muted }}>{`  —  ${c.detail}`}</Text> : null}</Text>)}</View>}
        {cv.education.length > 0 && <View wrap={false}><Text style={s.bar}>{labels.education}</Text>{cv.education.map((e) => <Text key={e.sourceId} style={{ marginBottom: 2 }}><Text style={{ fontFamily: "Helvetica-Bold" }}>{e.title}</Text>{e.detail ? <Text style={{ color: COLORS.muted }}>{`  —  ${e.detail}`}</Text> : null}</Text>)}</View>}
        {cv.languages.length > 0 && <View wrap={false}><Text style={s.bar}>{labels.languages}</Text><View style={s.langs}>{cv.languages.map((l) => <View key={l.sourceId} style={s.lang}><Text style={s.langName}>{l.name}</Text><Text style={s.langLevel}>{l.level}</Text></View>)}</View></View>}
        {cv.person.footer.length > 0 && <Text style={s.footer}>{cv.person.footer.join(" · ")}</Text>}
        <Text fixed style={s.pageNo} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </Page>
    </Document>,
  );
}

const l = StyleSheet.create({
  page: { paddingTop: 0, paddingBottom: 64, paddingHorizontal: 0, fontSize: 10.5, fontFamily: "Helvetica", color: COLORS.text, lineHeight: 1.5 },
  head: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.navyDark, paddingVertical: 22, paddingHorizontal: 56 },
  headText: { flexGrow: 1, flexShrink: 1, paddingRight: 16 },
  name: { fontSize: 22, lineHeight: 1.1, fontFamily: "Helvetica-Bold", color: "#FFFFFF", letterSpacing: 0.3 },
  role: { marginTop: 4, fontSize: 9.5, fontFamily: "Helvetica-Bold", color: "#CFE6F1", textTransform: "uppercase", letterSpacing: 1.2 },
  rule: { width: 36, height: 2, backgroundColor: "#7FC3E0", marginTop: 9, marginBottom: 8 },
  contactRow: { flexDirection: "row", flexWrap: "wrap" },
  contact: { fontSize: 8.3, color: "#F2F8FB", marginRight: 14, marginBottom: 2 },
  photo: { width: 74, height: 80, objectFit: "cover", borderWidth: 2, borderColor: "#FFFFFF" },
  strip: { height: 4, backgroundColor: COLORS.pale },
  body: { paddingHorizontal: 58, paddingTop: 30 },
  meta: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 26 },
  recipient: { flexShrink: 1, paddingRight: 16, fontSize: 10 },
  recipientFirst: { fontFamily: "Helvetica-Bold", color: "#0f172a" },
  date: { fontSize: 9.5, color: COLORS.muted, textAlign: "right" },
  subject: { fontSize: 12, fontFamily: "Helvetica-Bold", color: COLORS.navy, borderLeftWidth: 3, borderLeftColor: COLORS.navy, paddingLeft: 9, paddingVertical: 1, marginBottom: 18 },
  paragraph: { marginBottom: 10, textAlign: "justify" },
  closing: { marginTop: 8 },
  signature: { marginTop: 26, fontFamily: "Helvetica-Bold", color: "#0f172a" },
  signatureRole: { fontSize: 9, color: COLORS.muted },
  footer: { position: "absolute", bottom: 24, left: 58, right: 58, borderTopWidth: 0.75, borderTopColor: "#d6e4f5", paddingTop: 6, fontSize: 7.5, color: COLORS.muted, textAlign: "center" },
});

/**
 * A Swiss cover letter fits on one page: longer letters (text plus one line per paragraph and bullet)
 * get a slightly tighter type and spacing instead of spilling the closing onto a second page.
 */
export function letterDensity(letter: Letter): "normal" | "compact" | "tight" {
  const weight = letter.paragraphs.reduce((sum, p) => sum + p.length + 80 * (1 + (p.match(/\n/g)?.length ?? 0)), 0);
  return weight > 2900 ? "tight" : weight > 2200 ? "compact" : "normal";
}
const DENSE = {
  compact: StyleSheet.create({ page: { fontSize: 10, lineHeight: 1.42 }, body: { paddingTop: 22 }, meta: { marginBottom: 18 }, subject: { marginBottom: 12 }, paragraph: { marginBottom: 7 }, signature: { marginTop: 20 } }),
  tight: StyleSheet.create({ page: { fontSize: 9.6, lineHeight: 1.36 }, body: { paddingTop: 18 }, meta: { marginBottom: 14 }, subject: { marginBottom: 10 }, paragraph: { marginBottom: 5 }, signature: { marginTop: 16 } }),
};

/** Letterhead in the CV's corporate band (name, role, contact, photo), address block, accent subject and footer. */
export async function renderLetterPdf(letter: Letter, cv: ApplicationCv, job: LetterRecipient, photo: Photo | null = null) {
  const place = cv.person.contact[0] ?? "";
  const recipient = recipientLines(cv.locale, job, letter.recipient);
  const density = letterDensity(letter);
  const d = density === "normal" ? null : DENSE[density];
  return renderToBuffer(
    <Document title={letter.subject} author={cv.person.name} language={cv.locale}>
      <Page size="A4" style={d ? [l.page, d.page] : l.page}>
        <View style={l.head}>
          <View style={l.headText}>
            <Text style={l.name}>{cv.person.name}</Text>
            {cv.person.title ? <Text style={l.role}>{cv.person.title}</Text> : null}
            <View style={l.rule} />
            <View style={l.contactRow}>{cv.person.contact.map((item) => <Text key={item} style={l.contact}>{item}</Text>)}</View>
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt prop */}
          {photo && <Image style={l.photo} src={{ data: photo.data, format: photo.type }} />}
        </View>
        <View style={l.strip} />
        <View style={d ? [l.body, d.body] : l.body}>
          <View style={d ? [l.meta, d.meta] : l.meta}>
            <View style={l.recipient}>{recipient.map((line, i) => <Text key={i} style={i === 0 ? l.recipientFirst : undefined}>{line}</Text>)}</View>
            <Text style={l.date}>{letterDate(cv.locale, place)}</Text>
          </View>
          <Text style={d ? [l.subject, d.subject] : l.subject}>{letter.subject}</Text>
          <Text style={d ? [l.paragraph, d.paragraph] : l.paragraph}>{letter.salutation}{cv.locale === "de" ? "," : ""}</Text>
          {letter.paragraphs.map((p, i) => <Text key={i} style={d ? [l.paragraph, d.paragraph] : l.paragraph}>{p}</Text>)}
          <View wrap={false}>
            <Text style={l.closing}>{letter.closing}</Text>
            <Text style={d ? [l.signature, d.signature] : l.signature}>{letter.signature}</Text>
            {cv.person.title ? <Text style={l.signatureRole}>{cv.person.title}</Text> : null}
          </View>
        </View>
        <Text fixed style={l.footer}>{[cv.person.name, ...cv.person.contact.slice(1)].join("  ·  ")}</Text>
      </Page>
    </Document>,
  );
}
