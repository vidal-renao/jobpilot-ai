import {describe,it,expect} from "vitest";
import {plainText,normalizeFeedItem,validSourceUrl,detailMatches,boundedText} from "./feed";
import { detectSkills } from "./feed";
const item={id:123,internal_job_id:456,title:"Frontend Engineer",absolute_url:"https://job-boards.greenhouse.io/canonical/jobs/123",content:"&lt;p&gt;React, Next.js, TypeScript. Not JavaScriptual.&lt;/p&gt;",location:{name:"EMEA"}};
describe("public employer feed verification",()=>{
 it("normalizes observed source data and does not invent a publication date",()=>{
  const result=normalizeFeedItem(item,"canonical");expect(result?.skills).toEqual(["TypeScript","React","Next.js"]);expect(result?.summary).toBe("React, Next.js, TypeScript. Not JavaScriptual.");expect(result).not.toHaveProperty("datePosted");
 });
 it("rejects generic, malicious, cross-board and prospect URLs",()=>{
  for(const url of ["https://job-boards.greenhouse.io/canonical","http://127.0.0.1/jobs/123","https://job-boards.greenhouse.io.evil.test/canonical/jobs/123","https://job-boards.greenhouse.io/canonical/jobs/123?redirect=x"])expect(validSourceUrl(url)).toBe(false);
  expect(normalizeFeedItem({...item,internal_job_id:null},"canonical")).toBeNull();
  expect(normalizeFeedItem(item,"gitlab")).toBeNull();
  expect(normalizeFeedItem({title:"Invalid"},"canonical")).toBeNull();
 });
 it("requires an exact heading instead of a soft 404 or another job",()=>{
  expect(detailMatches("<h1>Frontend Engineer</h1>",item.title)).toBe(true);
  expect(detailMatches("<h1>Jobs</h1><p>Frontend Engineer</p>",item.title)).toBe(false);
  expect(detailMatches("<h1>Backend Engineer</h1>",item.title)).toBe(false);
 });
 it("bounds response bytes before parsing",async()=>{
  await expect(boundedText(new Response("0123456789"),5)).rejects.toThrow("SOURCE_TOO_LARGE");
  expect(await boundedText(new Response("ok"),5)).toBe("ok");
 });
});

it("decodes numeric entities safely in source summaries", () => {
 expect(plainText("Guests&#xa0;welcome &#233; &#x1F44B;")).toBe("Guests welcome é 👋");
 expect(plainText("&#999999999; &#xD800;")).toBe("&#999999999; &#xD800;");
});

it("does not read ordinary words as skills (teams, exchange, rest, react)", () => {
 expect(detectSkills("You will work across teams, exchange ideas, rest well and react quickly")).toEqual([]);
 expect(detectSkills("Support for Microsoft Teams, Exchange Online and RESTful services built with React")).toEqual(expect.arrayContaining(["Teams", "Exchange", "REST", "React"]));
 expect(detectSkills("Windows Server, Active Directory und Linux")).toEqual(["Linux", "Windows Server", "Active Directory"]);
});
it("reads workplace skills written inside sentences, in the posting's own language (closed list)", () => {
 expect(detectSkills("Gutes Grundverständnis von Windows-Arbeitsplätzen, Hardware, Peripheriegeräten und Druckern")).toEqual(["Hardware", "Windows-Clients", "Peripheriegeräte", "Drucker"]);
 expect(detectSkills("Support Windows desktops, printers and peripherals")).toEqual(["Windows clients", "Peripherals", "Printers"]);
 expect(detectSkills("Wir sind ein Druckerei-Betrieb mit flacher Hierarchie")).toEqual([]);
});
