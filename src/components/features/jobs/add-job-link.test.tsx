import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ previewText: vi.fn(), previewLink: vi.fn(), saveLinkedJob: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/(dashboard)/jobs/import-actions", () => m);
import { AddJobLink } from "./add-job-link";

const draft = { url: "https://ch.indeed.com/viewjob?jk=2a58ca1a02e33a4e", title: "IT Support Engineer", company: "NSC Global", location: "Basel, BS", workload: "100%", datePosted: null, summary: "NSC Global is seeking…", skills: ["Microsoft 365"], contact: null, quality: "structured" as const };

describe("AddJobLink — pasted job text", () => {
  beforeEach(() => { vi.clearAllMocks(); m.previewText.mockResolvedValue({ success: true, data: draft }); });

  it("fills company, place, workload and link from the copied page text", async () => {
    render(<AddJobLink />);
    fireEvent.click(screen.getByRole("tab", { name: "Texto de la oferta" }));
    fireEvent.change(screen.getByPlaceholderText("Pega aquí el texto de la oferta…"), { target: { value: "IT Support Engineer\nNSC Global\nBasel, BS\n100%\nVollständige Stellenbeschreibung\n…" } });
    fireEvent.click(screen.getByRole("button", { name: "Rellenar datos" }));
    await waitFor(() => expect(m.previewText).toHaveBeenCalled());
    expect(await screen.findByDisplayValue("NSC Global")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Basel, BS")).toBeInTheDocument();
    expect(screen.getByDisplayValue("100%")).toBeInTheDocument();
    expect(screen.getByDisplayValue("https://ch.indeed.com/viewjob?jk=2a58ca1a02e33a4e")).toBeInTheDocument();
  });

  it("reads text pasted into the job search straight away", async () => {
    render(<AddJobLink initialText={"IT Support Engineer\nNSC Global\nBasel, BS"} autoRead compact />);
    await waitFor(() => expect(m.previewText).toHaveBeenCalledWith("IT Support Engineer\nNSC Global\nBasel, BS"));
    expect(await screen.findByDisplayValue("IT Support Engineer")).toBeInTheDocument();
  });
});
