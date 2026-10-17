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
