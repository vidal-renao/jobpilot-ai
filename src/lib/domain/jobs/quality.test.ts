import { describe, expect, it } from "vitest";
import { cleanJobLocation, postingIssues, uniqueVacancies } from "./quality";
describe("vacancy quality", () => {
 it("rejects section headings and unknown employers without rejecting real roles", () => {
  expect(postingIssues({position:"Über die Example Group und deine neue Rolle",company:"Empresa no indicada"})).toHaveLength(2);
  expect(postingIssues({position:"Übersicht",company:"Benefits"})).toHaveLength(2);
  expect(postingIssues({position:"Benefits Specialist",company:"Example AG"})).toEqual([]);
  expect(postingIssues({position:"IT Support Engineer",company:"Example AG"})).toEqual([]);
 });
 it("removes mail prose from location", () => {
  expect(cleanJobLocation("The hiring team at example has received your application")).toBe("");
  expect(cleanJobLocation("Basel, BS")).toBe("Basel, BS");
 });
 it("collapses exact vacancy identifiers while preserving distinct jobs", () => {
  const rows=[{id:"1",verified_url:"https://ch.indeed.com/viewjob?jk=abc&utm_source=mail"},{id:"2",verified_url:"https://ch.indeed.com/viewjob?jk=abc"},{id:"3",verified_url:"https://ch.indeed.com/viewjob?jk=def"},{id:"4",verified_url:null}];
  expect(uniqueVacancies(rows).map(r=>r.id)).toEqual(["1","3","4"]);
 });
});
