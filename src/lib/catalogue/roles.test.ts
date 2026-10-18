import { describe, it, expect } from "vitest";
import { roleGroup } from "./roles";
describe("regional multi-sector roles", () => {
 it("recognizes equivalent titles across languages without matching unrelated sectors", () => {
  for (const title of ["Receptionist", "Réceptionniste", "Recepcionista", "Front Office Agent (w/m/d)"]) expect(roleGroup(title)).toBe("reception");
  expect(roleGroup("Koch / Köchin")).toBe("culinary");
  expect(roleGroup("Sachbearbeiter 50% (m/w/d)")).toBe("administration");
  expect(roleGroup("Pflegefachfrau")).toBe("nursing");
  expect(roleGroup("Software Engineer")).toBe("software");
 });
});
describe("role groups used for compatibility", () => {
 it("does not turn sales or a product name containing 'software' into a development role", () => {
  expect(roleGroup("Embedded Devices Software Solution Sales Manager (APAC)")).toBe("sales");
  expect(roleGroup("Software Alliances Director, EMEA")).toBe("sales");
  expect(roleGroup("Administrator - Desk Side Services, AMT Asset Management Software")).toBe("systems");
  expect(roleGroup("Koordinator:in Schuladministrations-Software 100%")).toBeNull();
  for (const title of ["Software Engineer III, Shopping Graph", "Hochschulpraktikant*in Software Entwicklung", "Senior Software Developer – Robotics", "Full Stack Developer (60-80%)", "Software Ingenieur Produktentwicklung"]) expect(roleGroup(title)).toBe("software");
 });
});
