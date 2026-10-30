/**
 * Recognises replies to applications and applications sent from the connected mailbox.
 * Pure functions: input is message metadata + text, output is a decision. Nothing is stored here.
 * Conservative by design — when unsure, it returns null and the status is left for the user.
 */
import { plainText } from "@/lib/domain/ingestion/feed";

export type MailEventKind = "sent" | "received" | "interview" | "rejected";

export interface TrackedApplication {
  jobId: string;
  status: string;
  company: string;
  jobUrl: string | null;
  position?: string;
}

export interface MailInput {
  from: string;
  to: string[];
  subject: string;
  html: string;
}

// Order matters: rejections usually also thank you for applying, so they are checked first.
const REJECTED = [
  /\babsage\b/i, /nicht (?:weiter )?berücksichtig/i, /anderen? (?:kandidat|bewerber)/i,
  /für (?:eine?n? )?andere[nr]? (?:kandidat|bewerber|person)/i, /nicht in die engere auswahl/i, /(?:stelle|position) (?:wurde |ist )?(?:bereits )?(?:anderweitig )?besetzt/i,
  /unfortunately.{0,100}(?:application|candidate|position|proceed|offer)/i, /not (?:to )?(?:move|moving|proceed|proceeding) forward/i, /decided to (?:pursue|proceed with) other/i, /position has been filled/i,
  /lamentablemente.{0,100}(?:candidatura|selecci[oó]n|puesto|continuar)/i, /no (?:podemos|vamos a) (?:continuar|seguir)/i, /no ha(?:s)? sido seleccionad[oa]|hemos (?:elegido|seleccionado) (?:a )?otr[oa]/i, /malheureusement.{0,100}(?:candidature|poste|retenu|suite)/i,
];
const INTERVIEW = [
  /einladung (?:zu(?:m)? )?(?:einem |einem persönlichen )?(?:vorstellungs)?gespräch/i, /(?:wir|ich).{0,40}(?:laden|möchten).{0,60}vorstellungsgespräch/i, /\binterview\b.{0,40}\b(?:einladen|einladung|termin|invite|invitation|schedule)/i,
  /(?:invite|invitation) you to (?:an? )?(?:interview|call|meeting)/i, /schedule (?:an? )?(?:interview|call)/i, /persönlich kennen ?(?:zu )?lernen/i,
  /(?:invit|concert|agend|program|coordinar|propon).{0,80}entrevista|entrevista.{0,60}(?:invitaci[oó]n|fecha|disponibilidad)/i,
  /(?:invit|propos|organis).{0,70}entretien/i,
  /(?:have|having|reviewed|seen).{0,30}(?:cv|resume).{0,80}(?:invite|meet|discuss)/i,
  /(?:he|hemos) (?:visto|revisado).{0,30}(?:cv|curr[ií]culum).{0,120}(?:invit|entrevista|conocerte)/i,
];
const RECEIVED = [
  /eingangsbestätigung/i, /bewerbung (?:ist )?(?:bei uns )?(?:gut )?(?:erhalten|eingegangen)/i, /(?:vielen )?dank für (?:ihre|deine) bewerbung/i,
  /(?:we(?:'ve| have)? received|thank you for) (?:your )?(?:job )?application/i, /hemos recibido tu candidatura/i, /gracias por tu candidatura/i,
];
const APPLICATION_SUBJECT = /\b(bewerbung|application|candidatura|candidature|motivationsschreiben)\b/i;

/** Classifies a reply from an employer. Returns null when it is not clearly one of the three kinds. */
export function classifyReply(subject: string, html: string): Exclude<MailEventKind, "sent"> | null {
  const current = html.split(/<blockquote\b|<div[^>]+(?:id|class)=["'][^"']*(?:divRplyFwdMsg|gmail_quote)/i)[0];
  const visible = plainText(current.split(/(?:\r?\n)(?:From:|Von:|De:|On .+wrote:|Am .+schrieb)/i)[0]);
  const body = `${subject}\n${visible.slice(0, 8000)}`;
  if (REJECTED.some((pattern) => pattern.test(body))) return "rejected";
  if (INTERVIEW.some((pattern) => pattern.test(body))) return "interview";
  if (RECEIVED.some((pattern) => pattern.test(body))) return "received";
  return null;
}

const LEGAL = /\b(ag|gmbh|sa|sàrl|sarl|ltd|llc|inc|kg|se|plc|group|holding|swiss|schweiz|switzerland|suisse|svizzera|international)\b/g;

/** Distinctive company tokens (legal forms and short words dropped), e.g. "Gebrüder Egli Maschinen AG" → [gebrüder, egli, maschinen]. */
export function companyTokens(company: string): string[] {
  const normalized = company.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\(.*?\)/g, " ").replace(LEGAL, " ");
  return [...new Set(normalized.split(/[^a-z0-9]+/).filter((token) => token.length >= 4))];
}

const normalizeMailText = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();

const domainOf = (address: string) => address.split("@")[1]?.toLowerCase() ?? "";
const hostOf = (url: string | null) => { try { return url ? new URL(url).hostname.replace(/^www\./, "").toLowerCase() : ""; } catch { return ""; } };
const GENERIC_DOMAINS = /(gmail|outlook|hotmail|gmx|bluewin|yahoo|icloud|proton|indeed|linkedin|jobs\.ch|jobup|smartrecruiters|greenhouse|workday|myworkdayjobs|successfactors|personio|recruitee|umantis|refline|softgarden|join\.com|lever\.co|teamtailor|abacus)/i;

/**
 * Finds the application a message refers to. A company matches when one of its distinctive tokens
 * appears in the sender/recipient domain, or in the subject. Ambiguous matches (two companies) return null.
 */
export function matchApplication(message: MailInput, applications: TrackedApplication[], counterpart: "from" | "to"): TrackedApplication | null {
  const addresses = counterpart === "from" ? [message.from] : message.to;
  const domains = addresses.map(domainOf).filter((domain) => domain && !GENERIC_DOMAINS.test(domain));
  const subject = message.subject.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const hits = applications.filter((application) => {
    const tokens = companyTokens(application.company);
    if (!tokens.length) return false;
    const jobHost = hostOf(application.jobUrl);
    const domainHit = domains.some((domain) => tokens.some((token) => domain.includes(token)) || (jobHost && !GENERIC_DOMAINS.test(jobHost) && (domain === jobHost || domain.endsWith(`.${jobHost}`))));
    const subjectHit = tokens.some((token) => new RegExp(`(?:^|[^a-z0-9])${token}(?:$|[^a-z0-9])`).test(subject));
    const body = normalizeMailText(plainText(message.html).slice(0,4000));
    const bodyHits = tokens.filter(token => body.split(" ").includes(token)).length;
    const bodyHit = tokens.length >= 2 ? bodyHits >= 2 : tokens[0]?.length >= 6 && bodyHits === 1;
    return domainHit || subjectHit || bodyHit;
  });
  if (hits.length === 1) return hits[0];
  if (!hits.length) return null;
  const content = normalizeMailText(message.subject + " " + plainText(message.html).slice(0, 4000));
  const ranked = hits.map(application => {
    const tokens = normalizeMailText(application.position ?? "").split(" ").filter(token => token.length >= 3 && !["the","and","und","der","die","das","all","with","for"].includes(token));
    const found = tokens.filter(token => content.split(" ").includes(token)).length;
    return {application, score: tokens.length >= 2 && found >= 2 ? found / tokens.length : 0};
  }).sort((a,b) => b.score-a.score);
  return ranked[0].score >= 0.6 && ranked[0].score > (ranked[1]?.score ?? 0) ? ranked[0].application : null;
}

/** Detects one event in a message: an application the user sent, or an employer reply. */
export function detectMailEvent(message: MailInput, mailbox: string, applications: TrackedApplication[]): { jobId: string; kind: MailEventKind } | null {
  const fromMe = message.from.toLowerCase() === mailbox.toLowerCase();
  if (fromMe) {
    if (!APPLICATION_SUBJECT.test(message.subject)) return null;
    const match = matchApplication(message, applications, "to");
    return match ? { jobId: match.jobId, kind: "sent" } : null;
  }
  const match = matchApplication(message, applications, "from");
  if (!match) return null;
  const kind = classifyReply(message.subject, message.html);
  return kind ? { jobId: match.jobId, kind } : null;
}

const RANK: Record<string, number> = { not_applied: 0, preparing: 1, applied: 2, interview: 3, rejected: 4, offer: 5 };

/** Status after an event. Only moves forward; never overrides an offer and never "un-rejects". */
export function nextStatus(current: string, kind: MailEventKind): string | null {
  const target = kind === "interview" ? "interview" : kind === "rejected" ? "rejected" : "applied";
  if (current === "offer" || current === "rejected") return null;
  return (RANK[target] ?? 0) > (RANK[current] ?? 0) ? target : null;
}

export const EVENT_NOTE: Record<MailEventKind, string> = {
  sent: "Detectado en tu correo: candidatura enviada.",
  received: "Detectado en tu correo: acuse de recibo de la empresa.",
  interview: "Detectado en tu correo: invitación a entrevista.",
  rejected: "Detectado en tu correo: respuesta negativa.",
};

/** Legacy associations remain provisional until the current evidence or the owner confirms them. */
export function needsLinkReview(event:{job_id:string;kind:string;sender?:string|null;subject?:string|null;body_text?:string|null;reviewed_at?:string|null},tracked:TrackedApplication[]):boolean {
 if(event.reviewed_at) return false;
 if(!event.sender || !event.subject) return true;
 const match=matchApplication({from:event.sender,to:[],subject:event.subject,html:event.body_text ?? ""},tracked,event.kind==="sent" ? "to" : "from");
 return match?.jobId!==event.job_id;
}
