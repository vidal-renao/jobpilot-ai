import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
const sendApplication = vi.hoisted(() => vi.fn());
const restoreApplication = vi.hoisted(() => vi.fn());
const updateLetter = vi.hoisted(() => vi.fn());
vi.mock("@/app/(dashboard)/applications/package-actions", () => ({
  confirmApplicationSent: vi.fn(), discardApplication: vi.fn(), rebuildApplication: vi.fn(), restoreApplication, updateContact: vi.fn(), updateLetter, sendApplication,
}));
import { PackageWorkspace } from "./package-workspace";
import type { ApplicationPackage } from "@/lib/domain/applications/package";
import type { SendOptions } from "@/lib/domain/applications/send";

const noAccount: SendOptions = { accounts: [], to: "", subject: "Bewerbung als System Engineer", body: "Sehr geehrte Damen und Herren,\n\nanbei meine Bewerbung als System Engineer.", attachments: ["Vidal_Motivationsschreiben_DE.pdf", "Vidal_CV_DE.pdf"] };
const withAccount: SendOptions = { ...noAccount, accounts: [{ id: "00000000-0000-4000-8000-0000000000aa", email: "vidalrenao.lab@outlook.com" }], to: "bewerbung@egli.ch" };

const base: ApplicationPackage = {
  id: "p", jobId: "j", profileId: "pr", profileName: "IT Systems", locale: "de", detectedLocale: "de", status: "draft",
  letter: { subject: "Bewerbung", salutation: "Guten Tag", paragraphs: ["Text"], closing: "Freundliche Grüsse", signature: "Vidal" },
  contact: null, letterEdited: false, gaps: [], application: null, updatedAt: "2026-10-14T10:00:00Z",
  job: { id: "j", owned: true, position: "System Engineer", company: "Egli", location: "Gossau", companyAddress: null, summary: null, key_skills: [], url: "https://example.ch/job" },
  cv: {
    version: 2, profileId: "00000000-0000-4000-8000-000000000001", locale: "de",
    person: { name: "Vidal", title: "System Engineer", subtitle: "", contact: [], summary: "", photoUrl: null, availability: null, footer: [] },
    labels: { profile: "Profil", competencies: "Kompetenzen", experience: "Erfahrung", knowledge: "Kenntnisse", certifications: "Zertifikate", education: "Ausbildung", languages: "Sprachen" },
    competencies: [], experience: [], knowledge: [], certifications: [], education: [], languages: [],
  },
};

describe("package decision buttons", () => {
  it("asks «¿Has enviado…?» only after opening the employer page, never before", () => {
    render(<PackageWorkspace pkg={{ ...base, application: { status: "preparing", date: null } }} profiles={[]} sendOptions={noAccount} />);
    expect(screen.queryByRole("button", { name: "Ya la he enviado" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sí, la he enviado" })).toBeNull();
    const apply = screen.getByRole("link", { name: "Aplicar en la web del empleador ↗" });
    expect(apply).toHaveAttribute("href", "https://example.ch/job");
    expect(screen.getByRole("button", { name: "Descartar esta candidatura" })).toBeInTheDocument();
    fireEvent.click(apply);
    expect(screen.getByRole("button", { name: "Sí, la he enviado" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Todavía no" }));
    expect(screen.queryByRole("button", { name: "Sí, la he enviado" })).toBeNull();
  });

  it("lets the user record an application sent through another channel", () => {
    render(<PackageWorkspace pkg={{ ...base, job: { ...base.job, url: null }, application: null }} profiles={[]} sendOptions={noAccount} />);
    expect(screen.queryByRole("link", { name: /Aplicar en la web/ })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: /Web del empleador/ }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar que ya la envié" }));
    expect(screen.getByRole("button", { name: "Sí, la he enviado" })).toBeInTheDocument();
  });

  it("shows a disabled «Oferta aplicada» once the application was sent elsewhere", () => {
    render(<PackageWorkspace pkg={{ ...base, application: { status: "interview", date: "2026-10-14" } }} profiles={[]} sendOptions={noAccount} />);
    expect(screen.getByRole("button", { name: "Oferta aplicada" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: /Aplicar en la web/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Descartar esta candidatura" })).toBeNull();
  });

  it("without a send-enabled account offers to connect Outlook and come back to this package", () => {
    render(<PackageWorkspace pkg={{ ...base, application: null }} profiles={[]} sendOptions={noAccount} />);
    fireEvent.click(screen.getByRole("tab", { name: /Enviar por correo/ }));
    const connect = screen.getByRole("link", { name: "Conectar Outlook con permiso de envío" });
    expect(connect.getAttribute("href")).toBe(`/api/integrations/microsoft/connect?send=1&returnTo=${encodeURIComponent("/applications/package/p")}`);
  });

  it("sends from the app only after reviewing recipient, subject and attachments and confirming", async () => {
    sendApplication.mockResolvedValue({ success: true, data: { to: "bewerbung@egli.ch", from: "vidalrenao.lab@outlook.com" } });
    render(<PackageWorkspace pkg={{ ...base, application: null }} profiles={[]} sendOptions={withAccount} />);
    expect(screen.getByRole("tab", { name: /Enviar por correo/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByDisplayValue("bewerbung@egli.ch")).toBeInTheDocument();
    expect(screen.getByText("Vidal_CV_DE.pdf")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar ahora" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Revisar envío" }));
    expect(screen.getByText("Confirma el envío")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
    await waitFor(() => expect(sendApplication).toHaveBeenCalledWith("p", expect.objectContaining({ accountId: "00000000-0000-4000-8000-0000000000aa", to: "bewerbung@egli.ch", subject: "Bewerbung als System Engineer" })));
    expect(await screen.findByText("Candidatura enviada a bewerbung@egli.ch.")).toBeInTheDocument();
  });

  it("explains what is missing instead of silently blocking, and offers the employer site", () => {
    render(<PackageWorkspace pkg={{ ...base, application: null }} profiles={[]} sendOptions={{ ...withAccount, to: "" }} />);
    // No address in the posting but a link: the employer site is the default channel.
    expect(screen.getByRole("tab", { name: /Web del empleador/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: /Enviar por correo/ }));
    expect(screen.getByText(/no indica un correo de candidatura/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Revisar envío" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Falta el correo del destinatario");
    expect(screen.queryByText("Confirma el envío")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("bewerbung@empresa.ch"), { target: { value: "hr@firma.ch" } });
    fireEvent.click(screen.getByRole("button", { name: "Revisar envío" }));
    expect(screen.getByText("Confirma el envío")).toBeInTheDocument();
  });

});

describe("undoing a wrong «Aplicado»", () => {
  it("a package marked as sent can go back to draft after a two-step confirmation", async () => {
    restoreApplication.mockResolvedValue({ success: true, data: null });
    render(<PackageWorkspace pkg={{ ...base, status: "sent", application: { status: "applied", date: "2026-10-14" } }} profiles={[]} sendOptions={noAccount} />);
    fireEvent.click(screen.getByRole("button", { name: "No la he enviado: volver a borrador" }));
    expect(restoreApplication).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sí, volver a borrador" }));
    await waitFor(() => expect(restoreApplication).toHaveBeenCalledWith("p"));
  });

  it("a draft that only shows «Aplicado» from the tracker can also be reopened; never after an interview", () => {
    const { unmount } = render(<PackageWorkspace pkg={{ ...base, application: { status: "applied", date: "2026-10-14" } }} profiles={[]} sendOptions={noAccount} />);
    expect(screen.getByRole("button", { name: "No la he enviado: volver a borrador" })).toBeInTheDocument();
    unmount();
    render(<PackageWorkspace pkg={{ ...base, status: "sent", application: { status: "interview", date: "2026-10-14" } }} profiles={[]} sendOptions={noAccount} />);
    expect(screen.queryByRole("button", { name: /volver a borrador/ })).toBeNull();
  });
});

describe("company address", () => {
  it("is editable and saved with the letter", async () => {
    updateLetter.mockResolvedValue({ success: true, data: null });
    render(<PackageWorkspace pkg={{ ...base, application: null }} profiles={[]} sendOptions={noAccount} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Dirección de la empresa" }), { target: { value: "Pfingstweidstrasse 60b\nCH-8005 Zürich" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar carta" }));
    await waitFor(() => expect(updateLetter).toHaveBeenCalledWith("p", expect.objectContaining({ recipient: ["Pfingstweidstrasse 60b", "CH-8005 Zürich"] })));
  });
});
