import { skillCoverage, type SkillEvidence } from "./score";
import { normalizeText, roleGroup } from "@/lib/catalogue/roles";

const skillAliases:Record<string,string>={"next js":"nextjs","node js":"nodejs","react js":"react","reactjs":"react","m365":"microsoft 365","office 365":"microsoft 365","ms 365":"microsoft 365","apis rest":"rest","rest api":"rest","rest apis":"rest","vmware vsphere":"vmware"};
export function canonicalSkill(value:string) {
  const normalized=normalizeText(value).replace(/^(react|next js|node js|windows server) \d+(?: \d+)*$/,"$1");
  return skillAliases[normalized] ?? normalized;
}
export function profileMatch(job:{position:string;key_skills:string[]},profile:{name:string;target_role:string|null}|null,skills:SkillEvidence[]) {
  if(!profile)return null;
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
  const evidence=skills.flatMap(skill=>skill.display_name==="DNS/DHCP"?[{...skill,display_name:"DNS"},{...skill,display_name:"DHCP"}]:[skill]);
  const coverage=skillCoverage(job.key_skills.map(canonicalSkill),evidence.map(skill=>({...skill,display_name:canonicalSkill(skill.display_name)})));
  if(!roleCompatible || !coverage || coverage.match_score===0)return null;
  // Generic tooling (Linux/Git/CI) alone does not establish development compatibility.
  const developmentSkills=new Set(["typescript","javascript","react","nextjs","nodejs","python","java","c#","php","sql","postgresql","mysql","supabase","rest","html","css","tailwind css"]);
  if(preferred==="software" && !coverage.evidence.some(item=>developmentSkills.has(item.requirement)))return null;
  return {...coverage,roleCompatible:true,why_match:`${coverage.evidence.length}/${job.key_skills.length} · ${target}`};
}
