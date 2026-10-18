import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
const saveCommitment = vi.hoisted(() => vi.fn());
vi.mock("@/app/(dashboard)/profile/actions", () => ({ saveCommitment }));
import { CommitmentForm } from "./commitment-form";

const empty = { seeksPermanent: false, openToTravel: false, openToRelocation: false, openToOnCall: false, flexibleHours: false, dailyLanguageId: null };

describe("CommitmentForm", () => {
  it("saves exactly what the user ticked, including the daily language", async () => {
    saveCommitment.mockImplementation(async (value: typeof empty) => ({ success: true, data: value }));
    render(<CommitmentForm initialValue={empty} languages={[{ id: "00000000-0000-4000-8000-000000000001", name: "Deutsch", level: "B2" }]} />);
    fireEvent.click(screen.getByLabelText(/Busco un puesto fijo/));
    fireEvent.click(screen.getByLabelText(/Disponible para guardias/));
    fireEvent.change(screen.getByLabelText(/Idioma que usas a diario/), { target: { value: "00000000-0000-4000-8000-000000000001" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar disponibilidad" }));
    await waitFor(() => expect(saveCommitment).toHaveBeenCalledWith({ ...empty, seeksPermanent: true, openToOnCall: true, dailyLanguageId: "00000000-0000-4000-8000-000000000001" }));
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });
});
