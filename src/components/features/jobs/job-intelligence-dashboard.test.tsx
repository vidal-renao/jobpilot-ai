import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ deleteJob: vi.fn(), refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("@/app/(dashboard)/jobs/actions", () => ({ deleteJob: mocks.deleteJob, setApplicationStatus: vi.fn(), toggleFavorite: vi.fn() }));
vi.mock("@/app/(dashboard)/applications/package-actions", () => ({ prepareApplication: vi.fn() }));
vi.mock("@/app/(dashboard)/jobs/import-actions", () => ({ previewLink: vi.fn(), saveLinkedJob: vi.fn() }));
import { JobIntelligenceDashboard } from "./job-intelligence-dashboard";

const NOW = new Date("2026-10-14T12:00:00Z").getTime();
const job = (over: Record<string, unknown>) => ({
  id: "j", position: "IT Supporter", company: "Acme", location: "Basel", contractType: null, workload: "100%", skills: [],
  datePosted: null, firstSeenAt: "2026-10-14T08:00:00Z", salary: null, sourceName: "Jobs.ch", directJobUrl: "https://example.ch/j",
  verifiedAt: "2026-10-14T08:00:00Z", summary: null, score: 80, recommendation: null, whyMatch: null, isFavorite: false,
  applicationStatus: "not_applied", packageId: null, deletable: false, area: null, coords: null, workMode: "onsite" as const, workloadMax: 100, ...over,
});
const render_ = (jobs: ReturnType<typeof job>[], matchingReady = true, profileName = "IT Systems") => render(
  <JobIntelligenceDashboard matchingReady={matchingReady} homePlace="Basel" ingestionStatus="success" profileName={profileName} timezone="Europe/Zurich" jobSort="recent" now={NOW} jobs={jobs} sources={[]} lastRun={null} />);

describe("job radar", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a saved favourite even when it does not match the active profile", () => {
    render_([job({ id: "a", position: "Compatible role" }), job({ id: "b", position: "Saved frontend role", score: null, isFavorite: true })]);
    expect(screen.queryByText("Saved frontend role")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "☆ Favoritas" }));
    expect(screen.getByText("Saved frontend role")).toBeInTheDocument();
    expect(screen.queryByText("Compatible role")).toBeNull();
  });

  it("shows how long each job has been published (or detected when the portal gives no date)", () => {
    render_([job({ id: "a", position: "Posted", datePosted: "2026-10-04" }), job({ id: "b", position: "Undated", firstSeenAt: "2026-10-09T08:00:00Z" })]);
    expect(screen.getByText("Publicada hace 10 días")).toBeInTheDocument();
    expect(screen.getByText("Detectada hace 5 días")).toBeInTheDocument();
  });

  it("deletes only the user's own jobs, after confirmation", async () => {
    mocks.deleteJob.mockResolvedValue({ success: true, data: null });
    render_([job({ id: "mine", position: "Mine", deletable: true }), job({ id: "shared", position: "Shared" })]);
    expect(screen.getAllByRole("button", { name: /Eliminar oferta/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar oferta: Mine" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(mocks.deleteJob).toHaveBeenCalledWith("mine"));
    expect(mocks.refresh).toHaveBeenCalled();
  });
});


describe("new user discovery", () => {
  it("shows the public catalogue without a profile or mailbox and does not invent scores", () => {
    render_([job({ position: "Public role", score: null })], false, "");
    expect(screen.getByText("Public role")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Configurar mi perfil" })).toHaveAttribute("href", "/profile/professional-profiles");
  });
  it("keeps discovery available when a profile has no selected skills", () => {
    render_([job({ position: "Public role", score: null })], false);
    expect(screen.getByText("Public role")).toBeInTheDocument();
    expect(screen.getByText(/Selecciona tus habilidades en el perfil/)).toBeInTheDocument();
  });
  it("lets a ready profile explicitly explore beyond its matches", () => {
    render_([job({ position: "Other role", score: null })]);
    expect(screen.queryByText("Other role")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Explorar todas las ofertas" }));
    expect(screen.getByText("Other role")).toBeInTheDocument();
  });
  it("distinguishes an empty catalogue from missing matches", () => {
    render_([], false, "");
    expect(screen.getByText(/No hay ofertas recientes disponibles/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Explorar todas las ofertas" })).toBeNull();
  });
});
