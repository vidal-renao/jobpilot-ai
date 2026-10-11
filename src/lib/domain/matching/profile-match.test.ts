import {describe,it,expect} from "vitest";
import {profileMatch,canonicalSkill} from "./profile-match";
const skills=[{id:"real-react",display_name:"React 19"},{id:"real-linux",display_name:"Linux"},{id:"real-next",display_name:"Next.js 16"},{id:"real-dns",display_name:"DNS/DHCP"}];
const fullstack={name:"Fullstack & AI",target_role:"Desarrollador Fullstack & Especialista IT"};
const systems={name:"IT Systems",target_role:"Ingeniero de Sistemas TI"};
describe("profile-aware evidence",()=>{
 it("changes the compatible set even when profiles share the same skills",()=>{
  const web={position:"Frontend Software Engineer",key_skills:["React","Next.js"]};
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
  const result=profileMatch({...job,key_skills:["React","Python"]},fullstack,skills);
  expect(result?.match_score).toBe(50);expect(result?.evidence).toEqual([{requirement:"react",masterSkillId:"real-react"}]);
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
describe("matching v2: alerts without descriptions and location",()=>{
 const itSkills=[{id:"m365",display_name:"Microsoft 365"},{id:"ad",display_name:"Active Directory"}];
 it("scores a compatible alert from the role only and flags unverified skills",()=>{
  const r=profileMatch({position:"ICT Supporter:in 60 - 80%",key_skills:[],location:"Basel"},systems,itSkills);
  expect(r?.skillsVerified).toBe(false);
  expect(r?.gaps).toEqual(["Sin descripción completa: habilidades no verificadas"]);
  expect(r?.match_score).toBe(Math.round(75*0.7+100*0.3));
  expect(r?.why_match).toContain("Suiza");
 });
 it("prefers Swiss and Liechtenstein jobs over remote and abroad",()=>{
  const at=(location:string)=>profileMatch({position:"System Administrator",key_skills:["Microsoft 365","Active Directory"],location},systems,itSkills)!.match_score;
  expect(at("8180 Bülach, ZH")).toBe(100);
  expect(at("Schaan")).toBe(100);
  expect(at("Remote, EMEA")).toBeLessThan(100);
  expect(at("Remote, EMEA")).toBeGreaterThan(at("Austin, Texas"));
 });
 it("still rejects incompatible roles and zero-overlap listings",()=>{
  expect(profileMatch({position:"AI Research Engineer - Human Data",key_skills:[],location:"Zürich, ZH"},systems,itSkills)).toBeNull();
  expect(profileMatch({position:"System Administrator",key_skills:["SAP"],location:"Basel"},systems,itSkills)).toBeNull();
 });
});
