import { z } from "zod";

export const BOARDS = { canonical:"Canonical", grafanalabs:"Grafana Labs", gitlab:"GitLab" } as const;
export type Board=keyof typeof BOARDS;
export const feedItem=z.object({id:z.number().int().positive(),internal_job_id:z.number().nullable(),title:z.string().min(2).max(500),absolute_url:z.url(),content:z.string().max(200000),location:z.object({name:z.string().max(500)})});
export const catalogueSkills = ["TypeScript","JavaScript","React","Next.js","Node.js","Python","Java","C#","PHP","SQL","PostgreSQL","MySQL","Supabase","Azure","AWS","Docker","Kubernetes","Linux","Windows Server","Active Directory","Microsoft 365","VMware","Hyper-V","PowerShell","ServiceNow","Jira","ITSM","TCP/IP","DNS","DHCP","VLAN","VPN","Firewall","Git","CI/CD","REST","HTML","CSS","Tailwind CSS","Terraform","Intune","Entra ID","ITIL","Citrix","SCCM","Exchange","SharePoint","Teams","macOS","Jamf","Okta","Windows 11","Windows 10",".NET","Scrum","Hardware","iOS","SLA"];
/**
 * Skill names that are also ordinary words ("teams", "exchange", "rest", "react") only count in
 * their technical form; everything else is a whole-word, case-insensitive catalogue match.
 */
const AMBIGUOUS_SKILLS: Record<string, RegExp> = {
  Teams: /\b(?:microsoft|ms)[\s-]+teams\b/i,
  Exchange: /\b(?:microsoft exchange|ms exchange|exchange server|exchange online)\b/i,
  REST: /\bREST(?:ful)?\b/,
  React: /\bReact(?:\.js|JS)?\b(?!\s+(?:to|on|quickly|swiftly)\b)/,
  // "M365" / "Office 365" are how postings usually write it.
  "Microsoft 365": /\b(?:microsoft|ms|office)[\s-]*365\b|\bM365\b/i,
  // Upper case only: "sla" is a word in other languages.
  SLA: /\bSLAs?\b/,
};
/**
 * Workplace skills postings write inside sentences ("Windows-Arbeitsplätzen", "Peripheriegeräten").
 * A closed, reviewed list: each phrase is reported in the posting's own language (the letter quotes
 * it) and maps to one canonical skill in `canonicalSkill`. Nothing outside this list is inferred.
 */
export const PHRASE_SKILLS: { label: string; pattern: RegExp }[] = [
  { label: "Windows-Clients", pattern: /\bWindows[-\s](?:Arbeitspl(?:atz|ätze|ätzen)|Clients?|Client-Umgebung(?:en)?)\b/i },
  { label: "Windows clients", pattern: /\bWindows\s+(?:desktops?|workstations?|endpoints?)\b/i },
  { label: "Peripheriegeräte", pattern: /\bPeripherie(?:ger(?:ä|ae)ten?)?\b/i },
  { label: "Peripherals", pattern: /\bperipherals?\b/i },
  { label: "Drucker", pattern: /\bDrucker[ns]?\b/i },
  { label: "Printers", pattern: /\bprinters?\b/i },
  // Ticket tools named generically ("Erfahrung mit Ticket Systemen"); counts as ITSM experience.
  { label: "Ticketsystem", pattern: /\bticket[\s-]?(?:system|tool)(?:e|en|s)?\b/i },
  { label: "Ticketing system", pattern: /\bticketing(?:\s+(?:system|tool)s?)?\b/i },
];

export function detectSkills(input: string): string[] {
  const text = ` ${input.toLowerCase()} `;
  const catalogue = catalogueSkills.filter((skill) => {
    const special = AMBIGUOUS_SKILLS[skill];
    if (special) return special.test(input);
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(text);
  });
  return [...catalogue, ...PHRASE_SKILLS.filter(({ pattern }) => pattern.test(input)).map(({ label }) => label)];
}
export function plainText(value: string) {
  return value.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (entity, hex, decimal) => { const code = Number.parseInt(hex ?? decimal, hex ? 16 : 10); return code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : entity; }).replace(/\s+/g," ").trim();
}
export function validSourceUrl(value:string) {
  try {const url=new URL(value);return url.protocol==="https:" && url.hostname==="job-boards.greenhouse.io" && !url.port && !url.username && !url.password && /^\/(canonical|grafanalabs|gitlab)\/jobs\/\d+$/.test(url.pathname) && !url.search && !url.hash;}catch{return false;}
}
export function normalizeFeedItem(value:unknown,board:Board) {
  const parsed=feedItem.safeParse(value);if(!parsed.success || !parsed.data.internal_job_id || !validSourceUrl(parsed.data.absolute_url))return null;
  const item=parsed.data;
  if(new URL(item.absolute_url).pathname !== `/${board}/jobs/${item.id}`)return null;
  const description=plainText(item.content);
  const skills=detectSkills(`${item.title} ${description}`);
  return {slug:`${board}:${item.id}`,title:item.title,company:BOARDS[board],location:item.location.name || "Location not specified",url:item.absolute_url,workModel:null,contractType:null,skills,summary:description.slice(0,600)};
}
/** Require the exact job title in the primary heading; a generic 200 page is not evidence. */
export function detailMatches(html:string,title:string) {
 const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
 return !!heading && plainText(heading).toLowerCase()===plainText(title).toLowerCase();
}
export async function boundedText(response:Response,maxBytes:number) {
 const reader=response.body?.getReader();if(!reader)throw new Error("EMPTY_RESPONSE");
 const decoder=new TextDecoder();let text="",size=0;
 try {for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)throw new Error("SOURCE_TOO_LARGE");text+=decoder.decode(value,{stream:true});}return text+decoder.decode();}
 finally {await reader.cancel();}
}
