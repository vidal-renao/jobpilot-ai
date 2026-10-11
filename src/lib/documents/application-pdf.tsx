import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ApplicationCv } from "@/lib/domain/applications/cv-builder";
import type { Letter } from "@/lib/domain/applications/letter";
import type { Photo } from "./photo";
import { COLORS, letterDate } from "./style";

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
            <Text style={s.contact}>{person.contact.join("  ·  ")}</Text>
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
  page: { paddingTop: 48, paddingBottom: 48, paddingHorizontal: 58, fontSize: 10.5, fontFamily: "Helvetica", color: COLORS.text, lineHeight: 1.45 },
  sender: { fontSize: 9, color: COLORS.muted, marginBottom: 26 },
  senderName: { fontSize: 13, fontFamily: "Helvetica-Bold", color: COLORS.navyDark, marginBottom: 2 },
  recipient: { marginBottom: 24 },
  date: { textAlign: "right", marginBottom: 20 },
  subject: { fontFamily: "Helvetica-Bold", marginBottom: 16 },
  paragraph: { marginBottom: 10 },
});

export async function renderLetterPdf(letter: Letter, cv: ApplicationCv, job: { company: string | null; location: string | null }, photo: Photo | null = null) {
  const place = cv.person.contact[0] ?? "";
  return renderToBuffer(
    <Document title={letter.subject} author={cv.person.name} language={cv.locale}>
      <Page size="A4" style={l.page}>
        <View style={[l.sender, { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }]}>
          <View style={{ flexShrink: 1, paddingRight: 12 }}><Text style={l.senderName}>{cv.person.name}</Text>{cv.person.title ? <Text>{cv.person.title}</Text> : null}<Text>{cv.person.contact.join("  ·  ")}</Text></View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt prop */}
          {photo && <Image style={{ width: 62, height: 66, objectFit: "cover" }} src={{ data: photo.data, format: photo.type }} />}
        </View>
        {(job.company || job.location) && <View style={l.recipient}>{job.company && <Text>{job.company}</Text>}{job.location && <Text>{job.location}</Text>}</View>}
        <Text style={l.date}>{letterDate(cv.locale, place)}</Text>
        <Text style={l.subject}>{letter.subject}</Text>
        <Text style={l.paragraph}>{letter.salutation}{cv.locale === "de" ? "," : ""}</Text>
        {letter.paragraphs.map((p, i) => <Text key={i} style={l.paragraph}>{p}</Text>)}
        <Text style={{ marginTop: 8 }}>{letter.closing}</Text>
        <Text style={{ marginTop: 22, fontFamily: "Helvetica-Bold" }}>{letter.signature}</Text>
      </Page>
    </Document>,
  );
}
