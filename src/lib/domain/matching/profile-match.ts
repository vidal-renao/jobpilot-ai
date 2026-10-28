import { skillCoverage, type SkillEvidence } from "./score";
import { normalizeText, roleGroup } from "@/lib/catalogue/roles";
import { locationFit } from "./location";

const skillAliases:Record<string,string>={"next js":"nextjs","node js":"nodejs","react js":"react","reactjs":"react","m365":"microsoft 365","office 365":"microsoft 365","ms 365":"microsoft 365","apis rest":"rest","rest api":"rest","rest apis":"rest","vmware vsphere":"vmware",
  // Closed phrase list (PHRASE_SKILLS): each language's wording counts as the same skill.
  "windows clients":"windows client","windows client":"windows client",
  "peripheriegerate":"peripherals","peripherie":"peripherals","peripherals":"peripherals",
  "drucker":"printers","printers":"printers",
  "ticketsystem":"itsm","ticketing system":"itsm"};
export function canonicalSkill(value:string) {
  const normalized=normalizeText(value).replace(/^(react|next js|node js|windows server) \d+(?: \d+)*$/,"$1");
  return skillAliases[normalized] ?? normalized;
}

/**
 * Profile skills written as a group ("DNS/DHCP", "Exchange/Outlook") stand for each named skill.
 * Only what the user's own label names is expanded; nothing related is inferred.
 */
const EVIDENCE_EXPANSIONS:Record<string,string[]>={
  "dns dhcp":["DNS","DHCP"],
  "exchange outlook":["Exchange","Outlook"],
  "windows 10 11":["Windows 10","Windows 11","Windows clients"],
  "windows 10":["Windows clients"],
  "windows 11":["Windows clients"],
  "impresoras y perifericos":["Printers","Peripherals"],
  "printers and peripherals":["Printers","Peripherals"],
  "drucker und peripheriegerate":["Printers","Peripherals"],
  "entra id e intune laboratorio propio":["Entra ID","Intune"],
  "centro de administracion m365":["Microsoft 365"],
  // The same portfolio labels in German and English (as the portfolio writes them).
  "drucker peripherie":["Printers","Peripherals"],
  "printers peripherals":["Printers","Peripherals"],
  "m365 admin center":["Microsoft 365"],
  "entra id und intune praxislabor":["Entra ID","Intune"],
  "entra id and intune personal lab":["Entra ID","Intune"],
  "group policy":["Group Policy","GPO"],
  // Work experience with Azure AD (renamed Entra ID in 2023) and Intune, as the portfolio states it.
  "azure ad entra id e intune":["Entra ID","Intune","Azure AD"],
  "azure ad entra id und intune":["Entra ID","Intune","Azure AD"],
  "azure ad entra id and intune":["Entra ID","Intune","Azure AD"],
};
export function expandEvidence(skills:SkillEvidence[]):SkillEvidence[] {
  return skills.flatMap(skill=>[skill,...(EVIDENCE_EXPANSIONS[normalizeText(skill.display_name)] ?? []).map(display_name=>({...skill,display_name}))]);
}

export const UNVERIFIED_SKILLS_GAP = "Sin descripción completa: habilidades no verificadas";
export const UNVERIFIED_LABEL = "Por verificar";
/** Fewer published skills than this is not enough evidence for a percentage. */
export const MIN_VERIFIABLE_SKILLS = 3;
const level = (score: number) => score >= 80 ? "Encaje alto" : score >= 50 ? "Encaje medio" : score >= 30 ? "Encaje bajo" : "Encaje mínimo";

// Experienced candidate looking for a permanent position: training places are not compatible.
const EARLY_CAREER=/\b(intern|internship|praktikum|praktikant|praktikantin|hochschulpraktikant|hochschulpraktikantin|werkstudent|werkstudentin|working student|student|studentische|trainee|apprentice|apprenticeship|lehrstelle|lernende|lernender|graduate|stagiaire|becario|becaria|practicas)\b/;
// Leadership, principal/architect and staff tracks need an explicitly matching target.
const SPECIALISED_TRACK=/\b(manager|director|head|chief|president|distinguished|fellow|principal|architect|staff|lead|teamlead|teamleiter|teamleitung|gerente|leiter|leitung|arquitecto|responsable)\b/;
/**
 * Technologies and fields that, named in the title, define the job. Compatible only when one of
 * the profile's own skills names it (e.g. a Java role needs Java in the profile).
 */
const TITLE_SPECIALISMS=["c++","c","rust","go","golang","java","kotlin","scala","swift","ruby","php","c#","net","dotnet","cobol","ios","android","flutter","embedded","firmware","fpga","robotics","robot","slam","computer vision","graphics","hmi","algorithms","research","phd","reinforcement learning","machine learning","ml","data scientist","data science","sap","salesforce","mainframe","sps","plc","ot","scada","python","kubernetes","k8s","openshift","citrix","sensor","sensoren"];
// Design, not engineering, even when the team is "Infrastructure".
const NON_ENGINEERING=/\b(designer|design manager)\b/;

export interface MatchProfile { id?: string; name: string; target_role: string | null }
export interface ProfileMatch {
  /** Skill coverage blended with location; null while the posting lists too few skills to verify. */
  match_score: number | null;
  recommendation: string;
  why_match: string;
  gaps: string[];
  evidence: { requirement: string; masterSkillId: string }[];
  roleCompatible: true;
  skillsVerified: boolean;
  locationScore: number | null;
  profileId: string | null;
  profileName: string;
}

/**
 * Explainable match. Gates: experienced, hands-on role of the profile's group, workable from CH/FL,
 * no defining technology outside the profile. Score: literal skill coverage (70 %) and published
 * location (30 %). Postings with fewer than three listed skills get no percentage: "Por verificar".
 */
export function profileMatch(job:{position:string;key_skills:string[];location?:string|null},profile:MatchProfile|null,skills:SkillEvidence[]):ProfileMatch|null {
  if(!profile || !skills.length)return null;
  const target=profile.target_role || profile.name;
  // "Go-Live" is a project phase, not the Go language.
  const title=` ${normalizeText(job.position)} `.replace(/ go live /g," golive ");
  if(EARLY_CAREER.test(title.trim()) || NON_ENGINEERING.test(title.trim()))return null;
  if(SPECIALISED_TRACK.test(title.trim()) && !SPECIALISED_TRACK.test(normalizeText(target)))return null;
  const preferred=roleGroup(target) ?? roleGroup(profile.name);
  const offered=roleGroup(job.position);
  const groups=preferred==="systems"?["systems","network","cloud"]:preferred==="software"?["software","ai"]:[preferred];
  const meaningful=normalizeText(target).split(" ").filter(word=>word.length>3 && !["senior","junior","engineer","specialist","ingeniero","especialista"].includes(word));
  const roleCompatible=preferred ? groups.includes(offered) : meaningful.some(word=>title.includes(` ${word} `));
  if(!roleCompatible)return null;
  const location=locationFit(job.location);
  if(location?.region==="outside")return null;
  const evidence=expandEvidence(skills).map(skill=>({...skill,display_name:canonicalSkill(skill.display_name)}));
  const own=new Set(evidence.map(skill=>skill.display_name));
  if(TITLE_SPECIALISMS.some(term=>title.includes(` ${term} `) && !own.has(term)))return null;

  const jobSkills=[...new Set(job.key_skills.filter(skill=>skill.trim()).map(canonicalSkill))];
  const coverage=jobSkills.length?skillCoverage(jobSkills,evidence):null;
  if(jobSkills.length && (!coverage || coverage.match_score===0))return null;
  // Generic tooling (Linux/Git/CI) alone does not establish development compatibility.
  const developmentSkills=new Set(["typescript","javascript","react","nextjs","nodejs","python","java","c#","php","sql","postgresql","mysql","supabase","rest","html","css","tailwind css"]);
  if(coverage && preferred==="software" && !coverage.evidence.some(item=>developmentSkills.has(item.requirement)))return null;

  const base={roleCompatible:true as const,locationScore:location?.score ?? null,profileId:profile.id ?? null,profileName:profile.name};
  if(!coverage || jobSkills.length<MIN_VERIFIABLE_SKILLS){
    const listed=coverage ? `${coverage.evidence.length}/${jobSkills.length} habilidades publicadas, insuficiente para puntuar` : "habilidades por verificar";
    return {...base,match_score:null,recommendation:UNVERIFIED_LABEL,why_match:[target,listed,location?.label].filter(Boolean).join(" · "),gaps:coverage ? coverage.gaps : [UNVERIFIED_SKILLS_GAP],evidence:coverage ? coverage.evidence : [],skillsVerified:false};
  }
  const score=Math.round(location ? coverage.match_score*0.7+location.score*0.3 : coverage.match_score);
  return {...base,match_score:score,recommendation:level(score),why_match:[target,`${coverage.evidence.length}/${jobSkills.length} habilidades`,location?.label].filter(Boolean).join(" · "),gaps:coverage.gaps,evidence:coverage.evidence,skillsVerified:true};
}

export interface ProfileCandidate { profile: MatchProfile; skills: SkillEvidence[] }

/**
 * When no profile passes the gates (e.g. a posting with too little text), the profile whose role
 * family matches the posting title is the safer default than simply the first one.
 */
export function profileForTitle<T extends MatchProfile>(position:string,profiles:T[]):T|null {
  const offered=roleGroup(position);
  if(!offered)return null;
  const family=(group:string|null)=>group==="systems"||group==="network"||group==="cloud"?"systems":group==="software"||group==="ai"?"software":group;
  return profiles.find(profile=>family(roleGroup(profile.target_role || profile.name) ?? roleGroup(profile.name))===family(offered)) ?? null;
}

/** Verified beats unverified, then the higher score; ties keep the first (default) profile. */
export function isBetterMatch(next:ProfileMatch,current:ProfileMatch|null) {
  if(!current)return true;
  if(next.skillsVerified!==current.skillsVerified)return next.skillsVerified;
  return (next.match_score ?? -1)>(current.match_score ?? -1);
}

/** Evaluates the job against every owned profile and keeps the best explainable match. */
export function bestProfileMatch(job:{position:string;key_skills:string[];location?:string|null},candidates:ProfileCandidate[]) {
  let best:ProfileMatch|null=null;
  for(const {profile,skills} of candidates){
    const match=profileMatch(job,profile,skills);
    if(match && isBetterMatch(match,best))best=match;
  }
  return best;
}
