import { describe, expect, it } from "vitest";
import { canonicalPortalUrl, emptyDraft, extractJobDraft, isPortalSearchWithoutJob, isPrivateAddress, jobDraftSchema, parseJobUrl } from "./link-import";

const page = (ld: unknown, extra = "") =>
  `<html><head><title>Ignored</title><script type="application/ld+json">${JSON.stringify(ld)}</script>${extra}</head><body></body></html>`;

describe("parseJobUrl", () => {
  it("accepts public https links and drops the fragment", () => {
    expect(parseJobUrl(" https://www.jobs.ch/de/stellenangebote/detail/abc/#top ").toString()).toBe("https://www.jobs.ch/de/stellenangebote/detail/abc/");
  });
  it.each([
    "http://www.jobs.ch/x", "https://localhost/x", "https://127.0.0.1/x", "https://[::1]/x", "https://intranet/x",
    "https://user:pw@jobs.ch/x", "https://jobs.ch:8443/x", "https://printer.local/x", "ftp://jobs.ch/x", "not a url",
  ])("rejects %s", (url) => {
    expect(() => parseJobUrl(url)).toThrow("INVALID_URL");
  });
});

describe("isPrivateAddress", () => {
  it.each(["10.0.0.1", "127.0.0.1", "169.254.169.254", "172.16.5.4", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"])(
    "flags %s", (address) => expect(isPrivateAddress(address)).toBe(true));
  it.each(["8.8.8.8", "185.199.108.153", "2606:4700::6810:84e5"])("allows %s", (address) => expect(isPrivateAddress(address)).toBe(false));
});

describe("extractJobDraft", () => {
  it("reads a schema.org JobPosting, including @graph wrappers and HTML descriptions", () => {
    const html = page({
      "@context": "https://schema.org",
      "@graph": [{ "@type": "WebPage" }, {
        "@type": "JobPosting",
        title: "System Engineer Digital Workplace (100%)",
        hiringOrganization: { "@type": "Organization", name: "Gebrüder Egli Maschinen AG" },
        jobLocation: { "@type": "Place", address: { addressLocality: "Rossrüti", addressRegion: "SG" } },
        datePosted: "2026-10-02T08:00:00+02:00",
        description: "&lt;p&gt;Du betreust unsere &lt;b&gt;Microsoft 365&lt;/b&gt;-Umgebung, Intune und PowerShell.&lt;/p&gt;",
      }],
    });
    const draft = extractJobDraft(html, "https://example.ch/job/1");
    expect(draft).toMatchObject({
      title: "System Engineer Digital Workplace (100%)", company: "Gebrüder Egli Maschinen AG", location: "Rossrüti, SG",
      workload: "100%", datePosted: "2026-10-02", quality: "structured",
    });
    expect(draft.summary).toContain("Du betreust unsere Microsoft 365");
    expect(draft.summary).not.toContain("<");
    expect(draft.skills).toEqual(expect.arrayContaining(["Microsoft 365", "Intune", "PowerShell"]));
  });

  it("handles a JobPosting inside an array and a remote location", () => {
    const html = page([{ "@type": ["JobPosting"], title: "Workplace Engineer", hiringOrganization: "Rocken", jobLocationType: "TELECOMMUTE" }]);
    expect(extractJobDraft(html, "https://x.ch/1")).toMatchObject({ title: "Workplace Engineer", company: "Rocken", location: "Remote" });
  });

  it("falls back to page metadata when there is no structured data", () => {
    const html = `<html><head><meta property="og:title" content="IT Supporter 80–100 % &amp; Helpdesk"><meta property="og:site_name" content="Muster AG"><meta name="description" content="Windows 11 und Active Directory"></head></html>`;
    expect(extractJobDraft(html, "https://muster.ch/jobs/1")).toMatchObject({
      title: "IT Supporter 80–100 % & Helpdesk", company: "Muster AG", workload: "80–100%", quality: "basic",
      skills: expect.arrayContaining(["Windows 11", "Active Directory"]),
    });
  });

  it("ignores malformed JSON-LD and reports nothing readable for empty pages", () => {
    const html = `<script type="application/ld+json">{not json</script>`;
    expect(extractJobDraft(html, "https://x.ch/1").quality).toBe("none");
  });
});

describe("extractJobDraft contact", () => {
  it("detects the contact at the end of the full description, beyond the stored summary", () => {
    const filler = "Aufgaben ".repeat(120);
    const description = `<p>${filler}</p><p>Human Ressources<br>Heidi Egli<br>T: +41 71 000 00 00</p>`;
    const html = `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "System Engineer", description, hiringOrganization: { name: "Gebrüder Egli" } })}</script>`;
    const draft = extractJobDraft(html, "https://example.ch/job/1");
    expect(draft.summary?.includes("Heidi")).toBe(false);
    expect(draft.contact).toEqual({ gender: "x", name: "Heidi Egli", source: "ad" });
  });

  it("has no contact when the posting names none", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "Supporter", description: "<p>Wir freuen uns auf Sie.</p>" })}</script>`;
    expect(extractJobDraft(html, "https://example.ch/job/2").contact).toBeNull();
  });
});

describe("jobDraftSchema", () => {
  it("accepts a manual entry without link and rejects non-https links", () => {
    const base = { ...emptyDraft(null), title: "IT Support", company: "Callista Group AG", location: "Zürich" };
    expect(jobDraftSchema.safeParse(base).success).toBe(true);
    expect(jobDraftSchema.safeParse({ ...base, url: "http://x.ch/1" }).success).toBe(false);
    expect(jobDraftSchema.safeParse({ ...base, title: "x" }).success).toBe(false);
  });
});

describe("canonicalPortalUrl", () => {
  it("reduces an Indeed search page to the selected job (vjk)", () => {
    expect(canonicalPortalUrl("https://ch.indeed.com/jobs?q=&l=Schweiz&from=searchOnHP%2Cwhereautocomplete&vjk=254979cba65e27c8"))
      .toEqual({ source: "indeed", externalId: "254979cba65e27c8", url: "https://ch.indeed.com/viewjob?jk=254979cba65e27c8" });
  });
  it("handles jobs.ch search pages (jobid) and LinkedIn searches (currentJobId)", () => {
    expect(canonicalPortalUrl("https://www.jobs.ch/de/stellenangebote/?jobid=1b2c3d4e-0000-4a4a-8b8b-123456789abc&term=it")?.url)
      .toBe("https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/");
    expect(canonicalPortalUrl("https://www.linkedin.com/jobs/search/?currentJobId=4478381360&keywords=it")?.url).toBe("https://www.linkedin.com/jobs/view/4478381360/");
    expect(canonicalPortalUrl("https://www.linkedin.com/jobs/view/it-support-at-muster-4478381360?trk=x")?.url).toBe("https://www.linkedin.com/jobs/view/4478381360/");
  });
  it("leaves company sites alone", () => {
    expect(canonicalPortalUrl("https://www.gebr-egli.ch/jobs/system-engineer")).toBeNull();
  });
});

describe("isPortalSearchWithoutJob", () => {
  it("flags result lists without a selected job", () => {
    expect(isPortalSearchWithoutJob("https://ch.indeed.com/jobs?q=it&l=Basel")).toBe(true);
    expect(isPortalSearchWithoutJob("https://www.linkedin.com/jobs/search/?keywords=it")).toBe(true);
  });
  it("does not flag a list with a selected job or a company page", () => {
    expect(isPortalSearchWithoutJob("https://ch.indeed.com/jobs?q=it&vjk=254979cba65e27c8")).toBe(false);
    expect(isPortalSearchWithoutJob("https://www.gebr-egli.ch/jobs/")).toBe(false);
  });
});
