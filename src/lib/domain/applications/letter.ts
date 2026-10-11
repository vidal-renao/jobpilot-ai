import { z } from "zod";
import { roleGroup } from "@/lib/catalogue/roles";
import type { ApplicationCv } from "./cv-builder";
import type { DocumentLocale } from "./language";

export const letterSchema = z.object({
  subject: z.string().trim().min(1).max(300),
  salutation: z.string().trim().min(1).max(200),
  paragraphs: z.array(z.string().trim().min(1).max(2500)).min(1).max(8),
  closing: z.string().trim().min(1).max(200),
  signature: z.string().trim().min(1).max(200),
});
export type Letter = z.infer<typeof letterSchema>;

export const contactSchema = z.object({
  gender: z.enum(["f", "m", "x"]),
  name: z.string().trim().min(2).max(120).regex(/^[\p{L}][\p{L}' .-]*$/u),
  source: z.enum(["ad", "user"]),
});
export type Contact = z.infer<typeof contactSchema>;

export interface LetterJob { id?: string; position: string; company: string | null; location: string | null; summary?: string | null }

const joinList = (items: string[], and: string) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`);
const companyKnown = (company: string | null) => Boolean(company && !/not specified|no indicada|nicht angegeben/i.test(company));
const SELF_EMPLOYED = /freelance|selbstst|self-employed|aut[oó]nomo/i;
const PASSIVE = /pasiv|passive|passiv|verständnis|comprensi/i;
const PORTFOLIO_BULLET = /(produktionsportfolio|production portfolio|portfolio de producci[oó]n)\s*:\s*(.+)$/i;

/** Stable 0..n-1 choice per job, so letters differ between jobs but never change on a rebuild. */
function variant(seed: string, n: number) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % n;
}

/** "ICT Supporter (m/w/d) 80-100%" → "ICT Supporter": gender markers and workload do not belong in a letter. */
export function cleanPosition(position: string) {
  return position
    .replace(/\(\s*[mwdfhx]\s*(?:\/\s*[mwdfhx]\s*)+\)/gi, " ")
    .replace(/\b\d{2,3}\s*(?:-|–|bis)\s*\d{2,3}\s*%|\b\d{2,3}\s*%/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;–-]+$/, "")
    .trim() || position.trim();
}

/** Contact person named in the ad text ("Ansprechperson: Frau Anna Muster"). Only explicit mentions count. */
export function contactFromAd(text: string | null | undefined): Contact | null {
  if (!text) return null;
  const match = text.match(/(?:Ansprechperson|Ansprechpartner(?:in)?|Kontaktperson|Kontakt|Contact person|Contact|Persona de contacto)\s*[:\-–]?\s*(Frau|Herr|Mrs?\.?|Ms\.?|Sra\.?|Sr\.?)?\s*((?:[A-ZÄÖÜÉÈ][\p{L}'-]+)(?:\s+[A-ZÄÖÜÉÈ][\p{L}'-]+){0,2})/u);
  if (!match) return null;
  const title = (match[1] ?? "").toLowerCase();
  const gender = /^(frau|ms|mrs|sra)/.test(title) ? "f" : /^(herr|mr|sr)/.test(title) ? "m" : "x";
  const parsed = contactSchema.safeParse({ gender, name: match[2], source: "ad" });
  return parsed.success ? parsed.data : null;
}

/** Personal salutation when the contact is known; the generic formula only when it is not. */
export function salutationFor(locale: DocumentLocale, contact: Contact | null) {
  const last = contact?.name.split(/\s+/).at(-1) ?? "";
  if (locale === "de") return !contact ? "Sehr geehrte Damen und Herren" : contact.gender === "f" ? `Sehr geehrte Frau ${last}` : contact.gender === "m" ? `Sehr geehrter Herr ${last}` : `Guten Tag ${contact.name}`;
  if (locale === "en") return !contact ? "Dear Hiring Team," : contact.gender === "f" ? `Dear Ms ${last},` : contact.gender === "m" ? `Dear Mr ${last},` : `Dear ${contact.name},`;
  return !contact ? "Estimado equipo de selección:" : contact.gender === "f" ? `Estimada Sra. ${last}:` : contact.gender === "m" ? `Estimado Sr. ${last}:` : `Estimado/a ${contact.name}:`;
}

/** The experience whose own text mentions most of the matched job skills; ties keep CV order (most recent first). */
export function mostRelevantExperience(cv: ApplicationCv, matchedSkills: string[]) {
  const scored = cv.experience.map((item, index) => {
    const text = `${item.title} ${item.bullets.join(" ")}`.toLowerCase();
    return { item, index, score: matchedSkills.filter((skill) => text.includes(skill.toLowerCase())).length };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored[0] ? { ...scored[0].item, latest: scored[0].index === 0 } : null;
}

type Family = "software" | "systems" | "general";
/** Words that make an achievement relevant for the kind of role (any of the three document languages). */
const FAMILY_WORDS: Record<Family, RegExp> = {
  software: /\b(app|apps|web|saas|software|plattform\w*|platform\w*|plataforma\w*|entwickl\w*|develop\w*|desarroll\w*|frontend|backend|api\w*|automati\w*)\b/i,
  systems: /\b(support|soporte|benutzer\w*|users?|usuarios?|ticket\w*|active directory|microsoft 365|netzwerk\w*|network\w*|redes?|server\w*|servidor\w*|backup\w*|sla|itil|servicenow|jira)\b/i,
  general: /$^/,
};
/** Two achievements of the chosen experience: literal skill mentions first, then words of the role family; ties keep the user's order. */
function pickProof(bullets: string[], skills: string[], family: Family) {
  return bullets
    .map((text, index) => ({ text, index, score: skills.filter((s) => text.toLowerCase().includes(s.toLowerCase())).length * 2 + (FAMILY_WORDS[family].test(text) ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 2).sort((a, b) => a.index - b.index).map((b) => b.text);
}
function familyOf(position: string, role: string): Family {
  const group = roleGroup(position) ?? roleGroup(role);
  return group === "software" || group === "ai" ? "software" : group && ["systems", "network", "cloud", "security"].includes(group) ? "systems" : "general";
}

const levelOf = (level: string) => level.match(/\b([ABC][12])\b/)?.[1] ?? level.split(/\s+[—–(]/)[0];

interface Facts {
  position: string; at: string | null; role: string; skills: string[]; family: Family; pick: (n: number) => number;
  relevant: ReturnType<typeof mostRelevantExperience>; proof: string[]; extras: string[]; products: string | null;
  active: string[]; passive: string[]; availability: string | null;
}

/** All sentences per language. Every placeholder is a fact from the CV, the ad or the match. */
const COPY: Record<DocumentLocale, {
  subject: (f: Facts) => string; and: string; closing: string;
  hook: Record<Family, ((f: Facts) => string)[]>; skills: (f: Facts) => string;
  lead: { own: (f: Facts) => string; latest: (f: Facts) => string; other: (f: Facts) => string; examples: string };
  extras: (f: Facts) => string; products: (f: Facts) => string; languages: (f: Facts) => string; finale: ((f: Facts) => string)[];
}> = {
  de: {
    subject: (f) => `Bewerbung als ${f.position}`, and: "und", closing: "Freundliche Grüsse",
    hook: {
      software: [
        (f) => `gute Software entsteht dort, wo saubere Technik auf echtes Verständnis für die Menschen trifft, die sie nutzen. Genau das reizt mich an Ihrer Stelle als ${f.position}${f.at ? ` bei ${f.at}` : ""}.`,
        (f) => `beim Lesen Ihrer Ausschreibung als ${f.position}${f.at ? ` bei ${f.at}` : ""} war mir schnell klar: Hier kann ich nicht nur mitentwickeln, sondern Produkte spürbar besser machen.`,
      ],
      systems: [
        (f) => `eine IT, die einfach funktioniert, fällt niemandem auf – und genau dafür sorge ich gerne. Deshalb hat mich Ihre Stelle als ${f.position}${f.at ? ` bei ${f.at}` : ""} sofort angesprochen.`,
        (f) => `zuverlässiger Support und stabile Systeme sind für mich keine Nebensache, sondern die Grundlage, damit ein Team gut arbeiten kann. Mit diesem Anspruch bewerbe ich mich als ${f.position}${f.at ? ` bei ${f.at}` : ""}.`,
      ],
      general: [(f) => `Ihre Ausschreibung als ${f.position}${f.at ? ` bei ${f.at}` : ""} hat mich angesprochen, weil sie genau dort ansetzt, wo meine Stärken liegen: ${f.role}.`],
    },
    skills: (f) => (f.skills.length > 1 ? ` ${joinList(f.skills, "und")} – die Schwerpunkte aus Ihrem Inserat – setze ich bereits in der Praxis ein.` : ` ${f.skills[0]} – ein Schwerpunkt aus Ihrem Inserat – setze ich bereits in der Praxis ein.`),
    lead: {
      own: (f) => `Derzeit arbeite ich selbstständig als ${f.relevant!.title}.`,
      latest: (f) => `Zuletzt war ich als ${f.relevant!.title} bei ${f.relevant!.company} tätig.`,
      other: (f) => `Besonders relevant für diese Stelle ist meine Erfahrung als ${f.relevant!.title} bei ${f.relevant!.company}.`,
      examples: "Zwei Beispiele, die zeigen, wie ich arbeite:",
    },
    extras: (f) => `Was ich darüber hinaus mitbringe: ${f.extras.join("; ")}.`,
    products: (f) => `Parallel dazu entwickle und betreibe ich eigene Anwendungen, die heute in Produktion laufen – darunter ${f.products}. So verbinde ich Betriebserfahrung mit dem Blick für moderne Lösungen.`,
    languages: (f) => `Sprachlich bin ich breit aufgestellt: ${joinList(f.active, "und")}${f.passive.length ? `; ${joinList(f.passive, "und")} verstehe ich dank meiner Muttersprache gut` : ""}.`,
    finale: [
      (f) => `${f.availability ? `${f.availability}. ` : ""}Ich freue mich darauf, Ihnen in einem persönlichen Gespräch zu zeigen, was ich zu Ihrem Team beitragen kann.`,
      (f) => `${f.availability ? `${f.availability} – ` : ""}gerne erzähle ich Ihnen in einem persönlichen Gespräch mehr darüber, wie ich Sie unterstützen kann.`,
    ],
  },
  en: {
    subject: (f) => `Application for ${f.position}`, and: "and", closing: "Kind regards",
    hook: {
      software: [
        (f) => `Good software happens where clean engineering meets a real understanding of the people who use it. That is exactly what draws me to your ${f.position} role${f.at ? ` at ${f.at}` : ""}.`,
        (f) => `Reading your ${f.position} vacancy${f.at ? ` at ${f.at}` : ""}, it was clear to me that this is a role where I can do more than ship features: I can make the product noticeably better.`,
      ],
      systems: [
        (f) => `IT that simply works goes unnoticed – and that is exactly what I like to deliver. This is why your ${f.position} role${f.at ? ` at ${f.at}` : ""} caught my attention straight away.`,
        (f) => `For me, reliable support and stable systems are not a side task but the foundation that lets a team do its best work. That is the standard I bring to your ${f.position} role${f.at ? ` at ${f.at}` : ""}.`,
      ],
      general: [(f) => `Your ${f.position} vacancy${f.at ? ` at ${f.at}` : ""} caught my attention because it builds on exactly where my strengths lie: ${f.role}.`],
    },
    skills: (f) => (f.skills.length > 1 ? ` ${joinList(f.skills, "and")} – the focus areas of your ad – are part of my hands-on work.` : ` ${f.skills[0]} – a focus area of your ad – is part of my hands-on work.`),
    lead: {
      own: (f) => `I currently work as a freelance ${f.relevant!.title}.`,
      latest: (f) => `Most recently I worked as ${f.relevant!.title} at ${f.relevant!.company}.`,
      other: (f) => `Particularly relevant to this role is my experience as ${f.relevant!.title} at ${f.relevant!.company}.`,
      examples: "Two examples of how I work:",
    },
    extras: (f) => `What I bring on top: ${f.extras.join("; ")}.`,
    products: (f) => `Alongside this I build and run my own applications in production, including ${f.products}, which keeps operational experience and modern solutions in one hand.`,
    languages: (f) => `I work across languages: ${joinList(f.active, "and")}${f.passive.length ? `; thanks to my native Spanish I also understand ${joinList(f.passive, "and")} well` : ""}.`,
    finale: [
      (f) => `${f.availability ? `${f.availability}. ` : ""}I would welcome the chance to show you in person what I can contribute to your team.`,
      (f) => `${f.availability ? `${f.availability} – ` : ""}I would be glad to tell you more in a personal conversation.`,
    ],
  },
  es: {
    subject: (f) => `Candidatura: ${f.position}`, and: "y", closing: "Un cordial saludo",
    hook: {
      software: [
        (f) => `El buen software nace donde la técnica limpia se encuentra con una comprensión real de las personas que lo usan. Eso es justo lo que me atrae de su puesto de ${f.position}${f.at ? ` en ${f.at}` : ""}.`,
        (f) => `Al leer su oferta de ${f.position}${f.at ? ` en ${f.at}` : ""} tuve claro que es un puesto donde no solo puedo desarrollar, sino mejorar el producto de forma visible.`,
      ],
      systems: [
        (f) => `Una IT que simplemente funciona no se nota, y precisamente de eso me gusta encargarme. Por eso su puesto de ${f.position}${f.at ? ` en ${f.at}` : ""} me interesó desde el primer momento.`,
        (f) => `Para mí, un soporte fiable y unos sistemas estables no son un detalle, sino la base para que un equipo trabaje bien. Con esa exigencia me presento al puesto de ${f.position}${f.at ? ` en ${f.at}` : ""}.`,
      ],
      general: [(f) => `Su oferta de ${f.position}${f.at ? ` en ${f.at}` : ""} me interesó porque parte justo de mis puntos fuertes: ${f.role}.`],
    },
    skills: (f) => (f.skills.length > 1 ? ` ${joinList(f.skills, "y")}, los ejes de su anuncio, forman parte de mi trabajo práctico.` : ` ${f.skills[0]}, uno de los ejes de su anuncio, forma parte de mi trabajo práctico.`),
    lead: {
      own: (f) => `Actualmente trabajo como autónomo: ${f.relevant!.title}.`,
      latest: (f) => `Mi experiencia más reciente es como ${f.relevant!.title} en ${f.relevant!.company}.`,
      other: (f) => `Especialmente relevante para este puesto es mi experiencia como ${f.relevant!.title} en ${f.relevant!.company}.`,
      examples: "Dos ejemplos de cómo trabajo:",
    },
    extras: (f) => `Además aporto: ${f.extras.join("; ")}.`,
    products: (f) => `En paralelo desarrollo y mantengo aplicaciones propias en producción, entre ellas ${f.products}, lo que me permite unir experiencia operativa y soluciones modernas.`,
    languages: (f) => `Trabajo en varios idiomas: ${joinList(f.active, "y")}${f.passive.length ? `; gracias al español también entiendo bien ${joinList(f.passive, "y")}` : ""}.`,
    finale: [
      (f) => `${f.availability ? `${f.availability}. ` : ""}Me encantaría mostrarles en una entrevista lo que puedo aportar a su equipo.`,
      (f) => `${f.availability ? `${f.availability}; ` : ""}con gusto les cuento más en una conversación personal.`,
    ],
  },
};

/**
 * Deterministic cover letter (no AI): a role-specific opening, the most relevant experience with
 * two of the user's own achievements, competencies that match the ad, own products in production,
 * languages and availability. Every fact comes from the CV, the ad or the literal skill match.
 */
export function buildLetter(cv: ApplicationCv, job: LetterJob, matchedSkills: string[], locale: DocumentLocale, contact: Contact | null = null): Letter {
  const copy = COPY[locale];
  const seed = job.id ?? `${job.position}|${job.company ?? ""}`;
  const relevant = mostRelevantExperience(cv, matchedSkills);
  const skillsLower = matchedSkills.map((s) => s.toLowerCase());
  const productsBullet = cv.experience.flatMap((e) => e.bullets).map((b) => b.match(PORTFOLIO_BULLET)?.[2]?.trim()).find(Boolean) ?? null;
  const family = familyOf(job.position, cv.person.title);
  const facts: Facts = {
    position: cleanPosition(job.position),
    at: companyKnown(job.company) ? job.company : null,
    role: cv.person.title,
    skills: matchedSkills.slice(0, 4),
    family,
    pick: (n) => variant(seed, n),
    relevant,
    proof: relevant ? pickProof(relevant.bullets.filter((b) => !PORTFOLIO_BULLET.test(b)), matchedSkills, family) : [],
    // Up to two further competencies of the user that fit the kind of role and do not repeat the skills already named.
    extras: cv.competencies.filter((c) => FAMILY_WORDS[family].test(c) && !skillsLower.slice(0, 4).some((s) => c.toLowerCase().includes(s))).slice(0, 2),
    products: productsBullet,
    active: cv.languages.filter((l) => !PASSIVE.test(l.level)).map((l) => `${l.name} (${levelOf(l.level)})`),
    passive: cv.languages.filter((l) => PASSIVE.test(l.level)).map((l) => l.name),
    availability: cv.person.availability,
  };
  const hooks = copy.hook[facts.family];
  const salutation = salutationFor(locale, contact);
  // German letters continue in lower case after "Sehr geehrte …,"; the others start a sentence.
  const opening = hooks[facts.pick(hooks.length)](facts) + (facts.skills.length ? copy.skills(facts) : "");
  const first = locale === "de" ? opening : opening.charAt(0).toUpperCase() + opening.slice(1);
  const experience = relevant
    ? `${SELF_EMPLOYED.test(relevant.company) && relevant.latest ? copy.lead.own(facts) : relevant.latest ? copy.lead.latest(facts) : copy.lead.other(facts)}${facts.proof.length ? ` ${copy.lead.examples}\n${facts.proof.map((b) => `– ${b}`).join("\n")}` : ""}`
    : null;
  const paragraphs = [
    first,
    experience,
    facts.extras.length ? copy.extras(facts) : null,
    facts.products ? copy.products(facts) : null,
    facts.active.length ? copy.languages(facts) : null,
    copy.finale[facts.pick(copy.finale.length)](facts),
  ].filter((p): p is string => Boolean(p));
  return { subject: copy.subject(facts), salutation, paragraphs, closing: copy.closing, signature: cv.person.name };
}
