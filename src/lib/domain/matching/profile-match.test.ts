import {describe,it,expect} from "vitest";
import {profileMatch,canonicalSkill,bestProfileMatch,expandEvidence,profileForTitle} from "./profile-match";
const skills=[{id:"real-react",display_name:"React 19"},{id:"real-linux",display_name:"Linux"},{id:"real-next",display_name:"Next.js 16"},{id:"real-dns",display_name:"DNS/DHCP"}];
const fullstack={name:"Fullstack & AI",target_role:"Desarrollador Fullstack & Especialista IT"};
const systems={name:"IT Systems",target_role:"Ingeniero de Sistemas TI"};
describe("profile-aware evidence",()=>{
 it("changes the compatible set even when profiles share the same skills",()=>{
  const web={position:"Frontend Software Engineer",key_skills:["React","Next.js","Linux"]};
  const infra={position:"Systems Administrator",key_skills:["Linux","DNS","DHCP"]};
  expect(profileMatch(web,fullstack,skills)?.match_score).toBe(100);
  expect(profileMatch(web,systems,skills)).toBeNull();
  expect(profileMatch(infra,fullstack,skills)).toBeNull();
  expect(profileMatch(infra,systems,skills)?.match_score).toBe(100);
 });
 it("requires real selected skill evidence and a profile",()=>{
  const job={position:"Software Engineer",key_skills:["Python"]};
  expect(profileMatch(job,fullstack,skills)).toBeNull();
  expect(profileMatch(job,fullstack,[])).toBeNull();
  expect(profileMatch(job,null,skills)).toBeNull();
  const result=profileMatch({...job,key_skills:["React","Python","SQL","Docker"]},fullstack,skills);
  expect(result?.match_score).toBe(25);expect(result?.evidence).toEqual([{requirement:"react",masterSkillId:"real-react"}]);
 });
 it("does not recommend development roles on Linux alone",()=>{expect(profileMatch({position:"Kernel Software Engineer",key_skills:["Linux","C++"]},fullstack,skills)).toBeNull();});
 it("does not recommend leadership or architecture on shared tools alone",()=>{
  for(const position of ["Senior Design Manager (Infrastructure)","Distinguished Engineer, Core DevOps","Software Architect"]){expect(profileMatch({position,key_skills:["Linux","React"]},systems,skills)).toBeNull();expect(profileMatch({position,key_skills:["React"]},fullstack,skills)).toBeNull();}
 });
 it("normalizes supported aliases without fabricating related skills",()=>{
  expect(canonicalSkill("Next.js 16")).toBe(canonicalSkill("Next.js"));
  expect(canonicalSkill("Java")).not.toBe(canonicalSkill("JavaScript"));
 });
});
describe("matching v3: no inflated scores, both profiles, coherent offers",()=>{
 const itSkills=[{id:"m365",display_name:"Microsoft 365"},{id:"ad",display_name:"Active Directory"},{id:"itil",display_name:"ITIL"}];
 it("never gives a percentage when the posting lists no skills (the 83 % bug)",()=>{
  const r=profileMatch({position:"Fullstack Web Developer",key_skills:[],location:"Zürich, ZH"},fullstack,skills);
  expect(r?.match_score).toBeNull();
  expect(r?.skillsVerified).toBe(false);
  expect(r?.recommendation).toBe("Por verificar");
  expect(r?.gaps).toEqual(["Sin descripción completa: habilidades no verificadas"]);
  expect(r?.why_match).toContain("habilidades por verificar");
 });
 it("needs at least three listed skills before scoring",()=>{
  const r=profileMatch({position:"System Engineer Linux",key_skills:["Linux"],location:"Luzern, LU"},systems,skills);
  expect(r?.match_score).toBeNull();
  expect(r?.why_match).toContain("1/1 habilidades publicadas, insuficiente para puntuar");
 });
 it("prefers Swiss and Liechtenstein jobs and drops offers outside CH/FL",()=>{
  const at=(location:string)=>profileMatch({position:"System Administrator",key_skills:["Microsoft 365","Active Directory","ITIL"],location},systems,itSkills)?.match_score;
  expect(at("8180 Bülach, ZH")).toBe(100);
  expect(at("Schaan")).toBe(100);
  expect(at("Remote, EMEA")).toBe(85);
  for(const location of ["Austin, Texas","Madrid (On-site)","Spain (Remote)","Office Based - Taipei, Taiwan","Chemnitz (On-site)","Home Based - Americas"])expect(at(location)).toBeUndefined();
 });
 it("still rejects incompatible roles and zero-overlap listings",()=>{
  expect(profileMatch({position:"AI Research Engineer - Human Data",key_skills:[],location:"Zürich, ZH"},systems,itSkills)).toBeNull();
  expect(profileMatch({position:"System Administrator",key_skills:["SAP"],location:"Basel"},systems,itSkills)).toBeNull();
 });
 it("drops training places, lead/staff tracks, designers and titles built on technologies outside the profile",()=>{
  for(const position of ["Hochschulpraktikant*in Software Entwicklung","Software Engineer Intern","Working Student: ICT Supporter 60%","Young Graduate in Data and Software Engineering","Staff Software Engineer, Shopping Graph","IT Service Desk Operations Lead","Teamleitung IT Support","UX Designer - Infrastructure","Golang Software Engineer","C++/Rust Graphics Software Engineer","Software Engineer Java 80-100%","Embedded Linux Senior Software Engineer","Python Software Engineer","SLAM Software Engineer","ICT-System Engineer Citrix 80–100 %"]){
   expect(profileMatch({position,key_skills:[],location:"Zürich, ZH"},fullstack,skills),position).toBeNull();
   expect(profileMatch({position,key_skills:[],location:"Zürich, ZH"},systems,itSkills),position).toBeNull();
  }
  expect(profileMatch({position:"IT Supporter Go-Live Rollout",key_skills:[],location:"Basel"},systems,itSkills)).not.toBeNull();
  // A technology in the title is fine when the profile has it.
  expect(profileMatch({position:"Python Software Engineer",key_skills:[],location:"Zürich, ZH"},fullstack,[...skills,{id:"py",display_name:"Python"}])).not.toBeNull();
 });
 it("keeps sales and qualifier uses of 'software' out of development",()=>{
  expect(profileMatch({position:"Embedded Devices Software Solution Sales Manager",key_skills:["Linux","React","Next.js"]},fullstack,skills)).toBeNull();
  expect(profileMatch({position:"Product Lead Electronic Technical Logbook at SWISS Aviation Software",key_skills:[],location:"Allschwil, BL"},fullstack,skills)).toBeNull();
 });
 it("evaluates every profile and keeps the best one, verified before unverified",()=>{
  const candidates=[{profile:{id:"f",...fullstack},skills},{profile:{id:"s",...systems},skills:itSkills}];
  const it_=bestProfileMatch({position:"IT Support Engineer",key_skills:["Microsoft 365","Active Directory","ITIL"],location:"Basel, BS"},candidates);
  expect(it_?.profileName).toBe("IT Systems");expect(it_?.match_score).toBe(100);
  const dev=bestProfileMatch({position:"Full Stack Developer",key_skills:[],location:"Basel, BS"},candidates);
  expect(dev?.profileName).toBe("Fullstack & AI");expect(dev?.match_score).toBeNull();
  expect(bestProfileMatch({position:"Koch / Köchin",key_skills:[],location:"Basel"},candidates)).toBeNull();
 });
 it("reads grouped profile labels as the skills they name",()=>{
  const names=expandEvidence([{id:"1",display_name:"Exchange/Outlook"},{id:"2",display_name:"Windows 10/11"},{id:"3",display_name:"Entra ID e Intune (laboratorio propio)"},{id:"4",display_name:"Centro de administración M365"}]).map(s=>s.display_name);
  expect(names).toEqual(expect.arrayContaining(["Exchange","Outlook","Windows 10","Windows 11","Entra ID","Intune","Microsoft 365"]));
  const r=profileMatch({position:"IT Supporter",key_skills:["Exchange","Intune","Windows 11"],location:"Basel"},systems,[{id:"x",display_name:"Exchange/Outlook"},{id:"y",display_name:"Entra ID e Intune (laboratorio propio)"},{id:"z",display_name:"Windows 10/11"}]);
  expect(r?.match_score).toBe(100);
 });
 it("reads the German and English portfolio labels like the Spanish ones",()=>{
  const de=[{id:"m",display_name:"M365 Admin Center"},{id:"d",display_name:"Drucker & Peripherie"},{id:"e",display_name:"Entra ID und Intune (Praxislabor)"}];
  const en=[{id:"m",display_name:"M365 admin center"},{id:"d",display_name:"Printers & peripherals"},{id:"e",display_name:"Entra ID and Intune (personal lab)"}];
  for(const own of [de,en]){
   const r=profileMatch({position:"IT Supporter",key_skills:["Microsoft 365","Peripheriegeräte","Intune"],location:"Basel"},systems,own);
   expect(r?.gaps).toEqual([]);
  }
 });
 it("macOS and iOS experience does not count as an MDM tool the profile never names",()=>{
  const own=[{id:"m",display_name:"macOS"},{id:"i",display_name:"iOS"}];
  const r=profileMatch({position:"IT Supporter",key_skills:["macOS","iOS","Jamf"],location:"Basel"},systems,own);
  expect(r?.match_score).toBeLessThan(100);
  expect(r?.gaps.join(" ")).toMatch(/jamf/i);
 });
 it("matches sentence-level workplace skills only through the closed equivalence list",()=>{
  const own=[{id:"h",display_name:"Hardware"},{id:"w",display_name:"Windows 10/11"},{id:"p",display_name:"Impresoras y periféricos"}];
  const r=profileMatch({position:"IT Supporter",key_skills:["Hardware","Windows-Clients","Peripheriegeräte"],location:"Basel"},systems,own);
  expect(r?.match_score).toBe(100);
  expect(r?.gaps).toEqual([]);
  // Without the profile skill the phrase stays a gap: nothing is inferred from related skills.
  const gap=profileMatch({position:"IT Supporter",key_skills:["Hardware","Windows-Clients","Peripheriegeräte"],location:"Basel"},systems,own.slice(0,2));
  expect(gap?.gaps).toEqual(["peripherals"]);
 });
});

describe("profileForTitle", () => {
  const profiles = [
    { id: "fs", name: "Fullstack & AI", target_role: "Desarrollador Fullstack & Especialista IT" },
    { id: "it", name: "IT Systems", target_role: "Soporte IT y Sistemas" },
  ];
  it("picks the systems profile for an M365 support posting and the developer profile for a web role", () => {
    expect(profileForTitle("2nd Level Support Engineer M365", profiles)?.id).toBe("it");
    expect(profileForTitle("Modern Workplace Specialist (w/m/d)", profiles)?.id).toBe("it");
    expect(profileForTitle("Fullstack Web Developer", profiles)?.id).toBe("fs");
  });
  it("returns null when the title names no known role family", () => {
    expect(profileForTitle("CHF 40 - CHF 55 an hour", profiles)).toBeNull();
  });
});
