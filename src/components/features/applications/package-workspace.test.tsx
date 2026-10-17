import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/(dashboard)/applications/package-actions", () => ({
  confirmApplicationSent: vi.fn(), discardApplication: vi.fn(), rebuildApplication: vi.fn(), restoreApplication: vi.fn(), updateContact: vi.fn(), updateLetter: vi.fn(),
}));
import { PackageWorkspace } from "./package-workspace";
import type { ApplicationPackage } from "@/lib/domain/applications/package";

const base: ApplicationPackage = {
  id: "p", jobId: "j", profileId: "pr", profileName: "IT Systems", locale: "de", detectedLocale: "de", status: "draft",
  letter: { subject: "Bewerbung", salutation: "Guten Tag", paragraphs: ["Text"], closing: "Freundliche Grüsse", signature: "Vidal" },
  contact: null, letterEdited: false, gaps: [], application: null, updatedAt: "2026-10-14T10:00:00Z",
  job: { id: "j", position: "System Engineer", company: "Egli", location: "Gossau", summary: null, key_skills: [], url: "https://example.ch/job" },
  cv: {
    version: 2, profileId: "00000000-0000-4000-8000-000000000001", locale: "de",
    person: { name: "Vidal", title: "System Engineer", subtitle: "", contact: [], summary: "", photoUrl: null, availability: null, footer: [] },
    labels: { profile: "Profil", competencies: "Kompetenzen", experience: "Erfahrung", knowledge: "Kenntnisse", certifications: "Zertifikate", education: "Ausbildung", languages: "Sprachen" },
    competencies: [], experience: [], knowledge: [], certifications: [], education: [], languages: [],
  },
};

describe("package decision buttons", () => {
  it("asks «¿Has enviado…?» only after opening the employer page, never before", () => {
    render(<PackageWorkspace pkg={{ ...base, application: { status: "preparing", date: null } }} profiles={[]} />);
    expect(screen.queryByRole("button", { name: "Ya la he enviado" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sí, la he enviado" })).toBeNull();
    const apply = screen.getByRole("link", { name: "Aplicar en la web del empleador ↗" });
    expect(apply).toHaveAttribute("href", "https://example.ch/job");
    expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
    fireEvent.click(apply);
    expect(screen.getByRole("button", { name: "Sí, la he enviado" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Todavía no" }));
    expect(screen.queryByRole("button", { name: "Sí, la he enviado" })).toBeNull();
  });

  it("lets the user record an application sent through another channel", () => {
    render(<PackageWorkspace pkg={{ ...base, job: { ...base.job, url: null }, application: null }} profiles={[]} />);
    expect(screen.queryByRole("link", { name: /Aplicar en la web/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Registrar que ya la envié" }));
    expect(screen.getByRole("button", { name: "Sí, la he enviado" })).toBeInTheDocument();
  });

  it("shows a disabled «Oferta aplicada» once the application was sent elsewhere", () => {
    render(<PackageWorkspace pkg={{ ...base, application: { status: "interview", date: "2026-10-14" } }} profiles={[]} />);
    expect(screen.getByRole("button", { name: "Oferta aplicada" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: /Aplicar en la web/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Descartar" })).toBeNull();
  });
});
