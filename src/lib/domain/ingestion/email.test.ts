import { describe, it, expect } from "vitest";
import { canonicalJobUrl, detectSource, parseAlertEmail } from "./email";

const jobsCh = `<table><tr><td>
<a href="https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/?utm_source=alert">IT Support Engineer 80-100%</a>
<br><span>Muster AG</span><br><span>Basel</span><br><span>80 – 100 %</span>
<a href="https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/">Stelle ansehen</a>
</td></tr><tr><td>
<a href="https://click.jobs.ch/track?url=https%3A%2F%2Fwww.jobs.ch%2Fde%2Fstellenangebote%2Fdetail%2F9f9f9f9f-1111-4c4c-9d9d-abcdefabcdef%2F">System Administrator</a>
<br>Beispiel GmbH<br>Chur
</td></tr><tr><td><a href="https://www.jobs.ch/de/unsubscribe">Abmelden</a></td></tr></table>`;

describe("job alert email parsing", () => {
  it("identifies the original sender, including forwarded alerts", () => {
    expect(detectSource("jobs.ch <alerts@mail.jobs.ch>", "")).toBe("jobs-ch");
    expect(detectSource("Vidal <vidal@outlook.com>", "---------- Forwarded ----------\nVon: Indeed <alert@indeed.com>\nBetreff: Jobs")).toBe("indeed");
    expect(detectSource("Indeed <donotreply@indeedmail.com>", "")).toBe("indeed");
    expect(detectSource("someone@evil.test", "")).toBeNull();
    expect(detectSource("x@jobs.ch.evil.test", "")).toBeNull();
  });

  it("extracts canonical jobs, unwraps tracking links and ignores non-job links", () => {
    const jobs = parseAlertEmail(jobsCh, "jobs-ch");
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toEqual({
      externalId: "1b2c3d4e-0000-4a4a-8b8b-123456789abc",
      url: "https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/",
      title: "IT Support Engineer 80-100%",
      company: "Muster AG",
      location: "Basel",
      workload: "80–100%",
      skills: [],
      summary: null,
    });
    expect(jobs[1]).toMatchObject({ title: "System Administrator", company: "Beispiel GmbH", location: "Chur", workload: null });
  });

  it("normalises Indeed and LinkedIn links and rejects lookalike hosts", () => {
    expect(canonicalJobUrl("https://ch.indeed.com/rc/clk?jk=0123456789abcdef&from=alert", "indeed")?.url).toBe("https://ch.indeed.com/viewjob?jk=0123456789abcdef");
    expect(canonicalJobUrl("https://www.linkedin.com/comm/jobs/view/4012345678/?trk=eml", "linkedin")?.url).toBe("https://www.linkedin.com/jobs/view/4012345678/");
    expect(canonicalJobUrl("https://linkedin.com.evil.test/jobs/view/4012345678/", "linkedin")).toBeNull();
    expect(canonicalJobUrl("javascript:alert(1)", "indeed")).toBeNull();
    expect(canonicalJobUrl("https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/", "indeed")).toBeNull();
  });

  it("keeps the visible snippet and only literal skills, dropping alert noise", () => {
    const html = '<a href="https://ch.indeed.com/rc/clk?jk=0123456789abcdef">IT Supporter:in 80%</a><br>Rapp AG<br>Basel<br>Easily apply<br>Just posted<br>Support für Microsoft 365, Intune und Windows 11 Clients.';
    const [job] = parseAlertEmail(html, "indeed");
    expect(job).toMatchObject({ company: "Rapp AG", location: "Basel", workload: "80%", summary: "Support für Microsoft 365, Intune und Windows 11 Clients." });
    expect(job.skills).toEqual(expect.arrayContaining(["Microsoft 365", "Intune", "Windows 11"]));
    expect(job.skills).not.toContain("Teams");
  });

  it("never leaks truncated markup into fields", () => {
    const html = '<a href="https://ch.indeed.com/rc/clk?jk=0123456789abcdee">Magaziner:in</a><br>Coop<br>Oberwil, BL<br>Gerade geschaltet<td align="center" val';
    const [job] = parseAlertEmail(html, "indeed");
    expect(job).toMatchObject({ company: "Coop", location: "Oberwil, BL" });
    expect(JSON.stringify(job)).not.toMatch(/<|>/);
  });

  it("never invents fields it cannot read", () => {
    const [job] = parseAlertEmail('<a href="https://www.linkedin.com/jobs/view/4012345678/">Digital Workplace Specialist</a>', "linkedin");
    expect(job).toMatchObject({ company: null, location: null, workload: null });
    expect(parseAlertEmail('<a href="https://www.linkedin.com/jobs/view/4012345678/">View job</a>', "linkedin")).toEqual([]);
  });
});
