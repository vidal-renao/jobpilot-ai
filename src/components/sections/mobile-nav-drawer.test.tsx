import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/profile/work-experience" }));
vi.mock("@/lib/i18n/actions", () => ({ changeLocale: vi.fn() }));

import { MobileNavDrawer } from "@/components/sections/mobile-nav-drawer";

const props = { email: "v@example.com", profiles: [{ id: "a", name: "IT Systems" }], activeProfileId: "a", onProfileChange: vi.fn(), onSignOut: vi.fn() };

describe("MobileNavDrawer", () => {
  it("offers every destination, the inbox and the profile sections (open on a profile route)", () => {
    render(<MobileNavDrawer open onClose={vi.fn()} {...props} />);
    const dialog = screen.getByRole("dialog");
    for (const label of ["Mi espacio", "Buscar ofertas", "Candidaturas", "Preparar candidatura", "Respuestas", "Avisos", "Documentos", "Mi perfil", "Experiencia", "Ayuda", "Ajustes"]) {
      expect(within(dialog).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(within(dialog).getByRole("link", { name: "Experiencia" })).toHaveAttribute("aria-current", "page");
    expect(within(dialog).getByRole("combobox")).toHaveValue("a");
  });

  it("closes with Escape and with the close button, and signs out", () => {
    const onClose = vi.fn();
    render(<MobileNavDrawer open onClose={onClose} {...props} />);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /Cerrar menú/ }));
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: /Cerrar sesión/ }));
    expect(props.onSignOut).toHaveBeenCalled();
  });

  it("is hidden from lg up, and inert while closed", () => {
    const { container } = render(<MobileNavDrawer open={false} onClose={vi.fn()} {...props} />);
    expect((container.firstChild as HTMLElement).className).toContain("lg:hidden");
    expect(container.querySelector("aside")?.hasAttribute("inert")).toBe(true);
  });
});
