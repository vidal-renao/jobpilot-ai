import { describe, it, expect } from "vitest";
import { regionalPosting, regionalDetailMatches } from "./smartrecruiters-feed";
const item = { id: "123", name: "Receptionist", company: { identifier: "AccorHotel", name: "Accor" }, location: { country: "ch", city: "Zürich" }, postingUrl: "https://jobs.smartrecruiters.com/AccorHotel/123-receptionist", releasedDate: "2026-10-17T10:00:00.000Z", jobAd: { sections: { jobDescription: { text: "<p>Welcome guests</p>" } } } };
describe("public regional source contract", () => {
 it("keeps source facts and never invents skills", () => { expect(regionalPosting(item, "AccorHotel", "123")).toMatchObject({ title: "Receptionist", skills: [], datePosted: "2026-10-17", location: "Zürich, Switzerland", summary: "Welcome guests" }); });
 it("rejects other countries and mismatched employer or vacancy", () => {
   expect(regionalPosting({ ...item, location: { country: "us", city: "Boston" } }, "AccorHotel", "123")).toBeNull();
   expect(regionalPosting(item, "SGS", "123")).toBeNull();
   expect(regionalPosting(item, "AccorHotel", "124")).toBeNull();
 });
 it("rejects credential URLs, external hosts and generic career links", () => {
   for (const postingUrl of ["https://evil.example/AccorHotel/123", "https://jobs.smartrecruiters.com/AccorHotel", "https://user@jobs.smartrecruiters.com/AccorHotel/123", "https://jobs.smartrecruiters.com/AccorHotel/124", "https://jobs.smartrecruiters.com/AccorHotel/123?redirect=evil"]) expect(regionalPosting({...item, postingUrl}, "AccorHotel", "123")).toBeNull();
 });
});

it("verifies the semantic job heading rather than a browser warning or generic page", () => {
 expect(regionalDetailMatches('<h1></h1><h1 class="job-title" itemprop="title">Receptionist</h1>', "Receptionist")).toBe(true);
 expect(regionalDetailMatches('<h1 itemprop="title">Other role</h1>', "Receptionist")).toBe(false);
 expect(regionalDetailMatches('<h1>Careers</h1>', "Receptionist")).toBe(false);
});

it("ignores unrelated video sections instead of rejecting valid text", () => {
 expect(regionalPosting({ ...item, jobAd: { sections: { ...item.jobAd.sections, videos: [] } } }, "AccorHotel", "123")).not.toBeNull();
});
