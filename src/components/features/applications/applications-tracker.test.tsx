import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));
const deleteApplications = vi.hoisted(() => vi.fn());
vi.mock("@/app/(dashboard)/applications/actions", () => ({ deleteApplications, saveDates: vi.fn(), saveNote: vi.fn(), removeNote: vi.fn() }));
vi.mock("@/app/(dashboard)/jobs/actions", () => ({ setApplicationStatus: vi.fn() }));
import { ApplicationsTracker } from "./applications-tracker";

const item = (id: string, status: string, position: string) => ({
  id, jobId: `00000000-0000-4000-8000-0000000000${id}`, position, company: "Firma", location: "Basel, BS", status,
  applicationDate: status === "preparing" ? null : "2026-10-23", followUpDate: null, directJobUrl: "", notes: [],
});
const items = [item("01", "applied", "Service & Reparatur"), item("02", "rejected", "Fullstack Web Developer"), item("03", "preparing", "Software Engineer"), item("04", "applied", "System Engineer")];

describe("ApplicationsTracker", () => {
  beforeEach(() => { window.localStorage.clear(); deleteApplications.mockReset(); refresh.mockReset(); });

  it("groups by status in pipeline order, collapsed until the + button opens a section", () => {
    render(<ApplicationsTracker items={items} />);
    const sections = screen.getAllByRole("region").filter((el) => el.tagName === "SECTION");
    expect(sections.map((el) => el.getAttribute("aria-label"))).toEqual(["Preparando", "Aplicado", "Rechazado"]);
    expect(screen.queryByText("System Engineer")).toBeNull();
    const toggle = within(screen.getByRole("region", { name: "Aplicado" })).getByRole("button", { expanded: false });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("System Engineer")).toBeInTheDocument();
    expect(screen.queryByText("Fullstack Web Developer")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("jobpilot.applications.open") ?? "[]")).toEqual(["applied"]);
  });

  it("selects a whole section and deletes only after an explicit confirmation", async () => {
    deleteApplications.mockResolvedValue({ success: true, data: { deleted: 2 } });
    render(<ApplicationsTracker items={items} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Seleccionar todas en Aplicado" }));
    const bar = screen.getByRole("region", { name: "Selección" });
    expect(within(bar).getByText("2 candidaturas seleccionadas")).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: /Eliminar seleccionadas/ }));
    expect(deleteApplications).not.toHaveBeenCalled();
    expect(within(bar).getByText(/2 ya enviadas perderán su fecha y estado/)).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: "Sí, eliminar 2" }));
    await waitFor(() => expect(deleteApplications).toHaveBeenCalledWith(["01", "04"]));
    expect(await screen.findByText("2 candidaturas eliminadas")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("selects single cards inside an open section and can clear the selection", () => {
    render(<ApplicationsTracker items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir todo" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Seleccionar Software Engineer" }));
    const bar = screen.getByRole("region", { name: "Selección" });
    expect(within(bar).getByText("1 candidatura seleccionada")).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: "Quitar selección" }));
    expect(screen.queryByRole("region", { name: "Selección" })).toBeNull();
  });
});
