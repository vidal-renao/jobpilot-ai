import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ prepareApplication: vi.fn(), deleteJobs: vi.fn(), restoreJobs: vi.fn(), enrichJob: vi.fn(), refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("@/app/(dashboard)/jobs/actions", () => ({ deleteJobs: mocks.deleteJobs, restoreJobs: mocks.restoreJobs, enrichJob: mocks.enrichJob, setApplicationStatus: vi.fn(), toggleFavorite: vi.fn() }));
vi.mock("@/app/(dashboard)/applications/package-actions", () => ({ prepareApplication: mocks.prepareApplication }));
const previewText = vi.hoisted(() => vi.fn());
vi.mock("@/app/(dashboard)/jobs/import-actions", () => ({ previewLink: vi.fn(), previewText, saveLinkedJob: vi.fn() }));
import { JobIntelligenceDashboard } from "./job-intelligence-dashboard";

const NOW = new Date("2026-10-17T12:00:00Z").getTime();
const job = (over: Record<string, unknown>) => ({
  id: "j", position: "IT Supporter", company: "Acme", location: "Basel", contractType: null, workload: "100%", skills: [],
  datePosted: null, firstSeenAt: "2026-10-17T05:54:00Z", salary: null, sourceName: "Jobs.ch", sourceKind: "email" as "email" | "own" | "catalogue", directJobUrl: "https://example.ch/j",
  verifiedAt: "2026-10-17T05:54:00Z", summary: null, score: 85, matchState: "verified" as "verified" | "unverified" | null, matchProfile: "IT Systems" as string | null, recommendation: null, whyMatch: null, isFavorite: false,
  applicationStatus: "not_applied", packageId: null, deletable: false, removable: true, hidden: false, owned: false, area: null, coords: null, workMode: "onsite" as const, workloadMax: 100, ...over,
});
const render_ = (jobs: ReturnType<typeof job>[]) => render(
  <JobIntelligenceDashboard homePlace="Basel" matchingReady ingestionStatus="success" profileName="IT Systems" timezone="Europe/Zurich" jobSort="recent" now={NOW} jobs={jobs} sources={[]} lastRun={null} />);

describe("job radar", () => {
  // Card view: these tests exercise the full card; the compact list has its own tests below.
  beforeEach(() => { vi.clearAllMocks(); Element.prototype.scrollIntoView = vi.fn(); localStorage.setItem("jobpilot.jobs.view", "cards"); });

  it("groups jobs by the day they reached JobPilot and shows how long they have been there", () => {
    render_([job({ id: "a", position: "Today role" }), job({ id: "b", position: "Old role", firstSeenAt: "2026-10-09T05:54:00Z", datePosted: "2026-10-07" })]);
    const today = screen.getByRole("region", { name: /Hoy/ });
    expect(within(today).getByText("Today role")).toBeInTheDocument();
    const old = screen.getByRole("region", { name: /9 de octubre/ });
    // Older days start closed: the header opens them.
    expect(within(old).queryByText("Old role")).toBeNull();
    fireEvent.click(within(old).getByRole("button", { expanded: false }));
    expect(within(old).getByText("Llevan una semana o más en JobPilot")).toBeInTheDocument();
    expect(within(old).getByText("En JobPilot hace 8 días")).toBeInTheDocument();
    expect(within(old).getByText(/7 oct\.? · hace 10 días/)).toBeInTheDocument();
  });

  it("colours the match by band (green / orange / orange-red / red)", () => {
    render_([job({ id: "a", position: "A", score: 92 }), job({ id: "b", position: "B", score: 55 }), job({ id: "c", position: "C", score: 35 }), job({ id: "d", position: "D", score: 10 })]);
    expect(screen.getByTitle("Encaje alto")).toHaveClass("bg-emerald-500");
    expect(screen.getByTitle("Encaje medio")).toHaveClass("bg-orange-400");
    expect(screen.getByTitle("Encaje bajo")).toHaveClass("bg-orange-600");
    expect(screen.getByTitle("Encaje mínimo")).toHaveClass("bg-red-600");
  });

  it("hero metrics jump to the matching jobs (favourites shown even when not compatible)", () => {
    render_([job({ id: "a", position: "Compatible role" }), job({ id: "b", position: "Saved frontend role", score: null, matchState: null, isFavorite: true })]);
    expect(screen.queryByText("Saved frontend role")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Favoritas: 1/ }));
    expect(screen.getByText("Saved frontend role")).toBeInTheDocument();
    expect(screen.queryByText("Compatible role")).toBeNull();
  });

  it("selects any job (own or shared) per day and removes them after a confirmation that says what happens", async () => {
    mocks.deleteJobs.mockResolvedValue({ success: true, data: { deleted: 2, hidden: 1, failed: 0 } });
    render_([job({ id: "m1", position: "Mine 1", deletable: true }), job({ id: "m2", position: "Mine 2", deletable: true }), job({ id: "s", position: "Shared" })]);
    expect(screen.getByRole("checkbox", { name: "Seleccionar: Shared" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /Seleccionar todas de Hoy/ }));
    const bar = screen.getByRole("region", { name: "Selección" });
    expect(within(bar).getByText("3 ofertas seleccionadas")).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: "Eliminar seleccionadas" }));
    expect(within(bar).getByText(/2 se eliminan definitivamente\. 1 se oculta solo para ti/)).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: "Sí, eliminar 3" }));
    await waitFor(() => expect(mocks.deleteJobs).toHaveBeenCalledWith(["m1", "m2", "s"]));
    expect(await screen.findByText("2 ofertas eliminadas · 1 oculta de tu radar")).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("keeps hidden jobs out of the radar and restores them from the «Ocultas» view", async () => {
    mocks.restoreJobs.mockResolvedValue({ success: true, data: { restored: 1 } });
    render_([job({ id: "v", position: "Visible role" }), job({ id: "h", position: "Hidden role", hidden: true })]);
    expect(screen.queryByText("Hidden role")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ocultas (1)" }));
    expect(screen.getByText("Hidden role")).toBeInTheDocument();
    expect(screen.queryByText("Visible role")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Restaurar" }));
    await waitFor(() => expect(mocks.restoreJobs).toHaveBeenCalledWith(["h"]));
    expect(await screen.findByText("1 oferta restaurada")).toBeInTheDocument();
  });

  it("deletes a single own job from its card after confirmation", async () => {
    mocks.deleteJobs.mockResolvedValue({ success: true, data: { deleted: 1, hidden: 0, failed: 0 } });
    render_([job({ id: "mine", position: "Mine", deletable: true })]);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar oferta: Mine" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(mocks.deleteJobs).toHaveBeenCalledWith(["mine"]));
  });

  it("a whole job page pasted into the search is imported instead of searched", async () => {
    previewText.mockResolvedValue({ success: true, data: { url: null, title: "IT Support Engineer", company: "NSC Global", location: "Basel, BS", workload: "100%", datePosted: null, summary: null, skills: [], contact: null, quality: "structured" } });
    render_([job({ id: "a" })]);
    const [search] = screen.getAllByRole("textbox", { name: "Buscar ofertas" });
    fireEvent.paste(search, { clipboardData: { getData: () => "IT Support Engineer\nNSC Global\nBasel, BS\nVollständige Stellenbeschreibung\nSupport für Windows." } });
    await waitFor(() => expect(previewText).toHaveBeenCalled());
    expect(await screen.findByDisplayValue("NSC Global")).toBeInTheDocument();
    expect(search).toHaveValue("");
  });
  it("shows «Por verificar» (grey, no percentage) for compatible jobs without enough skills, after verified ones", () => {
    render_([job({ id: "u", position: "Unverified role", score: null, matchState: "unverified" }), job({ id: "v", position: "Verified role", score: 64 }), job({ id: "x", position: "Not compatible", score: null, matchState: null })]);
    const flag = screen.getByTitle("Por verificar");
    expect(flag).toHaveClass("bg-slate-200");
    expect(flag).not.toHaveTextContent("%");
    expect(screen.queryByText("Not compatible")).toBeNull();
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Verified role", "Unverified role"]);
    for (const card of screen.getAllByRole("article")) expect(within(card).getByText("IT Systems")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Compatibilidad" }), { target: { value: "unverified" } });
    expect(screen.queryByText("Verified role")).toBeNull();
    expect(screen.getByText("Unverified role")).toBeInTheDocument();
  });

  it("verifies an own alert with the pasted posting text; shared jobs only get a hint", async () => {
    mocks.enrichJob.mockResolvedValue({ success: true, data: { skills: ["Microsoft 365", "Active Directory", "ITIL"], verified: true } });
    render_([job({ id: "own", position: "Own alert", score: null, matchState: "unverified", owned: true }), job({ id: "shared", position: "Shared alert", score: null, matchState: "unverified" })]);
    expect(screen.getByText(/Ábrelo para comprobar los requisitos/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Verificar encaje" }));
    const calc = screen.getByRole("button", { name: "Calcular encaje" });
    expect(calc).toBeDisabled();
    const text = "Own alert ".repeat(30);
    fireEvent.change(screen.getByLabelText(/Pega aquí el texto completo del anuncio/), { target: { value: text } });
    fireEvent.click(calc);
    await waitFor(() => expect(mocks.enrichJob).toHaveBeenCalledWith("own", text));
    expect(await screen.findByText(/3 habilidades detectadas · encaje recalculado/)).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("an own alert without the posting asks for the ad first, then prepares the application", async () => {
    const { NEEDS_POSTING } = await import("@/lib/domain/applications/needs-posting");
    mocks.prepareApplication.mockResolvedValueOnce({ success: false, error: NEEDS_POSTING }).mockResolvedValueOnce({ success: true, data: "pkg-1" });
    mocks.enrichJob.mockResolvedValue({ success: true, data: { skills: ["Windows 10", "macOS", "ITIL"], verified: true } });
    render_([job({ id: "own", position: "Mitarbeiter Servicedesk", score: null, matchState: "unverified", owned: true })]);
    fireEvent.click(screen.getByRole("button", { name: "Preparar candidatura" }));
    expect(await screen.findByText(/La alerta solo trae el título y la ciudad/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    const text = "Mitarbeiter Servicedesk ".repeat(20);
    fireEvent.change(screen.getByLabelText(/Pega aquí el texto completo del anuncio/), { target: { value: text } });
    const buttons = screen.getAllByRole("button", { name: "Preparar candidatura" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(mocks.enrichJob).toHaveBeenCalledWith("own", text));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/applications/package/pkg-1"));
    expect(mocks.prepareApplication).toHaveBeenCalledTimes(2);
  });

  it("keeps the panel open with the reason when the text belongs to another posting", async () => {
    mocks.enrichJob.mockResolvedValue({ success: false, error: "El texto no parece de esta oferta: no aparece «Own alert». Revisa que has copiado el anuncio correcto." });
    render_([job({ id: "own", position: "Own alert", score: null, matchState: "unverified", owned: true })]);
    fireEvent.click(screen.getByRole("button", { name: "Verificar encaje" }));
    fireEvent.change(screen.getByLabelText(/Pega aquí el texto completo del anuncio/), { target: { value: "x".repeat(250) } });
    fireEvent.click(screen.getByRole("button", { name: "Calcular encaje" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no parece de esta oferta");
  });

  describe("compact list and origins", () => {
    beforeEach(() => localStorage.setItem("jobpilot.jobs.view", "list"));

    it("shows one compact row per offer and opens the actions on demand", () => {
      render_([job({ id: "a", position: "Row role" })]);
      expect(screen.getByText("Row role")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Preparar candidatura" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Abrir: Row role" }));
      expect(screen.getByRole("button", { name: "Preparar candidatura" })).toBeInTheDocument();
    });

    it("sorts a day into its origins and filters by origin with real counts (pasted offers included)", () => {
      render_([
        job({ id: "e", position: "Alert role", sourceKind: "email" }),
        job({ id: "o", position: "Pasted role", sourceKind: "own", owned: true, directJobUrl: "" }),
        job({ id: "c", position: "Catalogue role", sourceKind: "catalogue" }),
      ]);
      const today = screen.getByRole("region", { name: /Hoy/ });
      expect(within(today).getByRole("heading", { name: "Alertas por email · 1" })).toBeInTheDocument();
      expect(within(today).getByRole("heading", { name: "Añadidas por ti · 1" })).toBeInTheDocument();
      const tabs = screen.getByRole("group", { name: "Origen de las ofertas" });
      fireEvent.click(within(tabs).getByRole("button", { name: /Añadidas por ti 1/ }));
      expect(screen.getByText("Pasted role")).toBeInTheDocument();
      expect(screen.queryByText("Alert role")).toBeNull();
      // Hero counter counts the pasted offer too.
      expect(screen.getByRole("button", { name: /^Añadidas por ti: 1 \(\+1 hoy\)/ })).toBeInTheDocument();
    });

    it("an offer pasted without a link has no broken «Ver oferta» link", () => {
      render_([job({ id: "o", position: "Pasted role", sourceKind: "own", owned: true, directJobUrl: "" })]);
      fireEvent.click(screen.getByRole("button", { name: "Abrir: Pasted role" }));
      expect(screen.queryByRole("link", { name: "Ver oferta ↗" })).toBeNull();
      expect(screen.getByText("Sin enlace")).toBeInTheDocument();
    });
  });
});
