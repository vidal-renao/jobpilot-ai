import {describe,it,expect} from "vitest";
import {effectivePackageStatus,isActiveApplication,applicationHref} from "./state";
describe("shared application state",()=>{
 it("removes externally sent applications from pending regardless of draft documents",()=>{
  for(const status of ["applied","interview","rejected","offer"]) expect(effectivePackageStatus("draft",status)).toBe("sent");
  expect(effectivePackageStatus("draft","preparing")).toBe("draft");
 });
 it("counts only open work and links to its actual job",()=>{
  expect(isActiveApplication("preparing")).toBe(true);
  expect(isActiveApplication("rejected")).toBe(false);
  expect(applicationHref("job-id")).toBe("/applications?application=job-id");
 });
});
