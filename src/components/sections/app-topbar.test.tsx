import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn(), signOut: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/profile/work-experience", useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("@/app/(dashboard)/profile-selection", () => ({ selectActiveProfile: mocks.select }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { signOut: mocks.signOut } }) }));
import { AppTopBar } from "./app-topbar";

const props = { profiles: [{ id: "one", name: "Systems" }, { id: "two", name: "Fullstack" }], activeProfileId: "one", initials: "JP", email: "candidate@example.com" };
describe("candidate portal header", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.select.mockResolvedValue({ error: null }); });
  it("keeps the profile section active on nested pages and exposes the account using Escape", () => {
    render(<AppTopBar {...props} />);
    expect(screen.getByRole("link", { name: "Mi perfil" })).toHaveAttribute("aria-current", "page");
    const button = screen.getByRole("button", { name: "Mi cuenta: candidate@example.com" });
    fireEvent.click(button);
    expect(screen.getByRole("link", { name: "Ajustes de la cuenta" })).toBeVisible();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });
  it("submits the selected profile through the existing authenticated action", async () => {
    render(<AppTopBar {...props} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Perfil profesional activo" }), { target: { value: "two" } });
    await waitFor(() => expect(mocks.select).toHaveBeenCalledWith("two"));
  });
  it("keeps the session screen and reports a failed sign-out", async () => {
    mocks.signOut.mockResolvedValue({ error: new Error("offline") });
    render(<AppTopBar {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Mi cuenta: candidate@example.com" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cerrar");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
