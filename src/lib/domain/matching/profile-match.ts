import { skillCoverage, type SkillEvidence } from "./score";
import { normalizeText, roleGroup } from "@/lib/catalogue/roles";
import { locationFit } from "./location";

const skillAliases:Record<string,string>={"next js":"nextjs","node js":"nodejs","react js":"react","reactjs":"react","m365":"microsoft 365","office 365":"microsoft 365","ms 365":"microsoft 365","apis rest":"rest","rest api":"rest","rest apis":"rest","vmware vsphere":"vmware"};
export function canonicalSkill(value:string) {
  const normalized=normalizeText(value).replace(/^(react|next js|node js|windows server) \d+(?: \d+)*$/,"$1");
  return skillAliases[normalized] ?? normalized;
}
export const MATCH_LEVELS = [{ min: 75, label: "Encaje alto" }, { min: 55, label: "Encaje medio" }, { min: 0, label: "Encaje bajo" }] as const;
const level = (score: number) => MATCH_LEVELS.find((entry) => score >= entry.min)!.label;
export const UNVERIFIED_SKILLS_GAP = "Sin descripción completa: habilidades no verificadas";

/**
 * Explainable match. Gate: compatible role. Dimensions: literal skill coverage (70%) and
 * published location (30%, CH/FL first). Alerts without listed skills are scored from the
 * role only and say so in `gaps` — nothing is inferred.
 */
export function profileMatch(job:{position:string;key_skills:string[];location?:string|null},profile:{name:string;target_role:string|null}|null,skills:SkillEvidence[]) {
  if(!profile || !skills.length)return null;
  const target=profile.target_role || profile.name;
  // Leadership and principal/architect tracks need an explicitly matching target.
  // Shared technologies alone must not turn a hands-on profile into a manager.
  const specialisedTrack=/\b(manager|director|head|chief|president|distinguished|fellow|principal|architect|gerente|leiter|arquitecto)\b/;
  if(specialisedTrack.test(normalizeText(job.position)) && !specialisedTrack.test(normalizeText(target)))return null;
  const preferred=roleGroup(target) ?? roleGroup(profile.name);
  const offered=roleGroup(job.position);
  const groups=preferred==="systems"?["systems","network","cloud"]:preferred==="software"?["software","ai"]:[preferred];
  const meaningful=normalizeText(target).split(" ").filter(word=>word.length>3 && !["senior","junior","engineer","specialist","ingeniero","especialista"].includes(word));
  const roleCompatible=preferred ? groups.includes(offered) : meaningful.some(word=>normalizeText(job.position).split(" ").includes(word));
  if(!roleCompatible)return null;
  const evidence=skills.flatMap(skill=>skill.display_name==="DNS/DHCP"?[{...skill,display_name:"DNS"},{...skill,display_name:"DHCP"}]:[skill]);
  const jobSkills=job.key_skills.filter(skill=>skill.trim());
  const coverage=jobSkills.length?skillCoverage(jobSkills.map(canonicalSkill),evidence.map(skill=>({...skill,display_name:canonicalSkill(skill.display_name)}))):null;
  if(jobSkills.length && (!coverage || coverage.match_score===0))return null;
  // Generic tooling (Linux/Git/CI) alone does not establish development compatibility.
  const developmentSkills=new Set(["typescript","javascript","react","nextjs","nodejs","python","java","c#","php","sql","postgresql","mysql","supabase","rest","html","css","tailwind css"]);
  if(coverage && preferred==="software" && !coverage.evidence.some(item=>developmentSkills.has(item.requirement)))return null;
  const location=locationFit(job.location);
  const roleScore=preferred && offered===preferred ? 75 : 60;
  const base=coverage ? coverage.match_score : roleScore;
  const score=Math.round(location ? base*0.7+location.score*0.3 : base);
  const why=[target, coverage ? `${coverage.evidence.length}/${jobSkills.length}` : "habilidades por verificar", location?.label].filter(Boolean).join(" · ");
  return {
    match_score:score,
    recommendation:level(score),
    why_match:why,
    gaps:coverage ? coverage.gaps : [UNVERIFIED_SKILLS_GAP],
    evidence:coverage ? coverage.evidence : [],
    roleCompatible:true as const,
    skillsVerified:Boolean(coverage),
    locationScore:location?.score ?? null,
  };
}
