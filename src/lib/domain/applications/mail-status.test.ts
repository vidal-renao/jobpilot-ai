import { describe, expect, it } from "vitest";
import { classifyReply, companyTokens, detectMailEvent, matchApplication, nextStatus, type TrackedApplication } from "./mail-status";

const apps: TrackedApplication[] = [
  { jobId: "egli", status: "applied", company: "Gebrüder Egli Maschinen AG", jobUrl: "https://ch.indeed.com/viewjob?jk=6ff3c380fb9d928e" },
  { jobId: "callista", status: "applied", company: "Callista Group AG", jobUrl: null },
  { jobId: "beone", status: "preparing", company: "BeOne Medicines (BeiGene)", jobUrl: "https://beone.wd5.myworkdayjobs.com/x" },
];

describe("classifyReply", () => {
  it("detects rejections before thanks", () => {
    expect(classifyReply("Ihre Bewerbung", "<p>Vielen Dank für Ihre Bewerbung. Leider müssen wir Ihnen mitteilen, dass wir uns für eine andere Kandidatin entschieden haben.</p>")).toBe("rejected");
    expect(classifyReply("Your application", "Unfortunately we have decided not to move forward.")).toBe("rejected");
  });
  it("detects interview invitations", () => {
    expect(classifyReply("Einladung zum Vorstellungsgespräch", "Gerne möchten wir Sie persönlich kennenlernen.")).toBe("interview");
    expect(classifyReply("Next steps", "We would like to invite you to an interview next week.")).toBe("interview");
  });
  it("detects acknowledgements", () => {
    expect(classifyReply("Eingangsbestätigung", "Ihre Bewerbung ist bei uns eingegangen.")).toBe("received");
    expect(classifyReply("Application received", "Thank you for your application to the role.")).toBe("received");
  });
  it("returns null for unrelated mail", () => {
    expect(classifyReply("Newsletter Oktober", "Neue Produkte im Shop")).toBeNull();
  });
});

describe("companyTokens", () => {
  it("drops legal forms, parentheses and short words", () => {
    expect(companyTokens("Gebrüder Egli Maschinen AG")).toEqual(["gebruder", "egli", "maschinen"]);
    expect(companyTokens("Callista Group AG")).toEqual(["callista"]);
    expect(companyTokens("BeOne Medicines (BeiGene)")).toEqual(["beone", "medicines"]);
  });
});

describe("matchApplication", () => {
  it("matches by sender domain", () => {
    expect(matchApplication({ from: "bewerbung@gebr-egli.ch", to: [], subject: "Ihre Bewerbung", html: "" }, apps, "from")?.jobId).toBe("egli");
  });
  it("matches by subject when the sender uses an ATS domain", () => {
    expect(matchApplication({ from: "noreply@myworkday.com", to: [], subject: "BeOne Medicines – Application update", html: "" }, apps, "from")?.jobId).toBe("beone");
  });
  it("ignores generic domains and ambiguous matches", () => {
    expect(matchApplication({ from: "max@gmail.com", to: [], subject: "Hallo", html: "" }, apps, "from")).toBeNull();
    expect(matchApplication({ from: "x@y.ch", to: [], subject: "Egli und Callista", html: "" }, apps, "from")).toBeNull();
  });
});

describe("detectMailEvent", () => {
  const mailbox = "vidal-31@hotmail.com";
  it("recognises an application sent from the mailbox", () => {
    expect(detectMailEvent({ from: mailbox, to: ["bewerbung@gebr-egli.ch"], subject: "Bewerbung als System Engineer", html: "" }, mailbox, apps)).toEqual({ jobId: "egli", kind: "sent" });
  });
  it("ignores sent mail that is not an application", () => {
    expect(detectMailEvent({ from: mailbox, to: ["info@gebr-egli.ch"], subject: "Frage zur Lieferung", html: "" }, mailbox, apps)).toBeNull();
  });
  it("recognises a rejection from the company", () => {
    expect(detectMailEvent({ from: "hr@callista.ch", to: [mailbox], subject: "Ihre Bewerbung", html: "Leider können wir Ihre Bewerbung nicht berücksichtigen." }, mailbox, apps)).toEqual({ jobId: "callista", kind: "rejected" });
  });
});

describe("nextStatus", () => {
  it("only moves forward", () => {
    expect(nextStatus("preparing", "sent")).toBe("applied");
    expect(nextStatus("applied", "received")).toBeNull();
    expect(nextStatus("applied", "interview")).toBe("interview");
    expect(nextStatus("interview", "rejected")).toBe("rejected");
    expect(nextStatus("interview", "received")).toBeNull();
    expect(nextStatus("offer", "rejected")).toBeNull();
    expect(nextStatus("rejected", "interview")).toBeNull();
  });
});

describe("reply precision",()=>{
 it("recognises the requested CV invitation wording",()=>{expect(classifyReply("Tu candidatura","He visto tu CV y nos gustaría enviarte una invitación para conocerte.")).toBe("interview");});
 it("does not turn a delayed interview into a rejection",()=>{
  expect(classifyReply("Interview invitation","Unfortunately the interviewer is unavailable. We invite you to an interview on Friday.")).toBe("interview");
 });
 it("ignores hypothetical interviews in acknowledgements",()=>{
  expect(classifyReply("Candidatura recibida","Hemos recibido tu candidatura. Si avanzas, te contactaremos para una entrevista.")).toBe("received");
 });
 it("resolves two jobs at one employer only when the role is clear",()=>{
  const roles=[{jobId:"a",status:"applied",company:"Example Tech AG",jobUrl:null,position:"IT Support Engineer"},{jobId:"b",status:"applied",company:"Example Tech AG",jobUrl:null,position:"Software Developer"}];
  expect(matchApplication({from:"hr@example-tech.test",to:[],subject:"IT Support Engineer – application update",html:""},roles,"from")?.jobId).toBe("a");
  expect(matchApplication({from:"hr@example-tech.test",to:[],subject:"Application update",html:""},roles,"from")).toBeNull();
 });
 it("does not classify a quoted old rejection as the current reply",()=>{
  expect(classifyReply("Interview invitation",'<p>We invite you to an interview.</p><blockquote>Unfortunately we rejected your application.</blockquote>')).toBe("interview");
 });
});
