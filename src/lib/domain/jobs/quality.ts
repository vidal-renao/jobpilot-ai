/** Shared validation for imported vacancies. No records are removed. */
const SECTION = /^(?:(?:übersicht|overview|benefits|vorteile|aufgaben|anforderungen|dein profil|ihr profil|was wir bieten|job description|stellenbeschreibung)\s*$|über\s+(?:uns\b|die\b)|about\s+(?:us\b|the\b)|sobre\s+(?:nosotros\b|la\b))/i;
const UNKNOWN = /^(?:empresa no indicada|company not (?:specified|provided)|unknown|benefits|vorteile|übersicht|not specified|n\/a)$/i;
export function postingIssues(job: { position: string; company?: string | null }): string[] {
  const issues: string[] = [];
  if (job.position.trim().length < 3 || SECTION.test(job.position.trim())) issues.push("Confirma el puesto: parece un encabezado del anuncio.");
  if (!job.company?.trim() || UNKNOWN.test(job.company.trim())) issues.push("Confirma el nombre de la empresa antes de preparar o enviar.");
  return issues;
}
export function cleanJobLocation(value: string | null | undefined): string {
  const location = value?.trim() ?? "";
  if (/^(?:location not specified|location unavailable|ubicación no indicada|ubicación no especificada|ort nicht angegeben)$/i.test(location)) return "";
  return /application|bewerbung|candidatura|hiring team|received your|thank you|vielen dank/i.test(location) || location.length > 160 ? "" : location;
}
/** Collapse identical URLs, never roles that merely share a title. */
export function vacancyKey(id: string, url: string | null | undefined): string {
  if (!url) return "id:" + id;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const indeed = parsed.searchParams.get("jk") ?? parsed.searchParams.get("vjk");
    if (/(^|\.)indeed\.com$/.test(host) && indeed) return "indeed:" + indeed;
    const linkedin = parsed.pathname.match(/\/jobs\/view\/(\d+)/)?.[1];
    if (/(^|\.)linkedin\.com$/.test(host) && linkedin) return "linkedin:" + linkedin;
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) if (/^(utm_|tracking|ref$|source$)/i.test(key)) parsed.searchParams.delete(key);
    parsed.searchParams.sort();
    return host + parsed.pathname.replace(/\/$/, "") + "?" + parsed.searchParams;
  } catch { return "id:" + id; }
}
export function uniqueVacancies<T extends { id: string; verified_url?: string | null }>(jobs: T[], preferred: ReadonlySet<string> = new Set()): T[] {
  const rows = new Map<string,T>();
  for (const job of jobs) { const key=vacancyKey(job.id,job.verified_url); const existing=rows.get(key); if(!existing || (!preferred.has(existing.id) && preferred.has(job.id))) rows.set(key,job); }
  return [...rows.values()];
}

export const STALE_DOCUMENTS = "Regenera los documentos tras corregir la oferta.";
