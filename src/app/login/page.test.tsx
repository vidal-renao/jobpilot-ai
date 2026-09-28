import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const { requestLink, signIn } = vi.hoisted(() => ({ requestLink: vi.fn(), signIn: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/sections/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/lib/supabase/email-link", () => ({ requestEmailSignIn: requestLink }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { signInWithPassword: signIn } }) }));
import LoginPage from "./page";
beforeEach(() => { vi.clearAllMocks(); requestLink.mockResolvedValue({ error: null }); });
it("offers email-link access without requiring or changing a password", async () => {
  render(<LoginPage />);
  expect(screen.queryByLabelText(/^Contraseña/)).toBeNull();
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: "owner@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar enlace de acceso" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Tu contraseña no cambia"));
  expect(requestLink).toHaveBeenCalledWith("owner@example.test", window.location.origin);
  expect(signIn).not.toHaveBeenCalled();
});
it("shows rate limiting and retains password access as an alternative", async () => {
  requestLink.mockResolvedValue({ error: { status: 429 } });
  render(<LoginPage />);
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: "owner@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar enlace de acceso" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Espera unos minutos"));
  fireEvent.click(screen.getByRole("button", { name: "Entrar con contraseña" }));
  expect(screen.getByLabelText(/^Contraseña/)).toHaveAttribute("autocomplete", "current-password");
});
