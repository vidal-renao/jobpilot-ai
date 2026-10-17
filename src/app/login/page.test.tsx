import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { requestLink, signIn, github, google } = vi.hoisted(() => ({ requestLink: vi.fn(), signIn: vi.fn(), github: vi.fn(), google: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/sections/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/lib/supabase/email-link", () => ({ requestEmailSignIn: requestLink }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { signInWithPassword: signIn } }) }));
vi.mock("@/lib/supabase/social-login", () => ({ signInWithGitHub: github, signInWithGoogle: google }));
import LoginPage from "./page";
beforeEach(() => { vi.clearAllMocks(); requestLink.mockResolvedValue({ error: null }); vi.stubEnv("NEXT_PUBLIC_AUTH_EMAIL_LINK_ENABLED", "true"); vi.stubEnv("NEXT_PUBLIC_AUTH_GITHUB_ENABLED", "false"); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_AUTH_GOOGLE_ENABLED", "false"); });
it("hides Google until configured", () => {
  render(<LoginPage />);
  expect(screen.queryByRole("button", { name: "Continuar con Google" })).toBeNull();
});
it("starts Google once and blocks competing login methods while redirecting", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_GOOGLE_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_AUTH_GITHUB_ENABLED", "true");
  google.mockResolvedValue({ error: null });
  render(<LoginPage />);
  const button = screen.getByRole("button", { name: "Continuar con Google" });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(google).toHaveBeenCalledTimes(1));
  expect(google).toHaveBeenCalledWith(window.location.origin);
  expect(screen.getByRole("button", { name: "Continuar con GitHub" })).toBeDisabled();
  expect(signIn).not.toHaveBeenCalled();
  expect(requestLink).not.toHaveBeenCalled();
});
it.each(["returned", "thrown"])("recovers safely from %s Google errors", async (kind) => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_GOOGLE_ENABLED", "true");
  if (kind === "returned") google.mockResolvedValue({ error: { message: "private provider detail" } });
  else google.mockRejectedValue(new Error("private provider detail"));
  render(<LoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No se pudo conectar con Google"));
  expect(screen.getByRole("alert")).not.toHaveTextContent("private provider detail");
  expect(screen.getByRole("button", { name: "Continuar con Google" })).toBeEnabled();
});
it("offers email-link access without requiring or changing a password", async () => {
  render(<LoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Entrar con enlace por correo" }));
  expect(screen.queryByLabelText(/^Contraseña/)).toBeNull();
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: "owner@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar enlace de acceso" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Tu contraseña no cambia"));
  expect(requestLink).toHaveBeenCalledWith("owner@example.test", window.location.origin);
  expect(signIn).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Volver a enviar en 60s" })).toBeDisabled();
});
it("shows rate limiting and retains password access as an alternative", async () => {
  requestLink.mockResolvedValue({ error: { status: 429 } });
  render(<LoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Entrar con enlace por correo" }));
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: "owner@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar enlace de acceso" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Espera unos minutos"));
  fireEvent.click(screen.getByRole("button", { name: "Entrar con contraseña" }));
  expect(screen.getByLabelText(/^Contraseña/)).toHaveAttribute("autocomplete", "current-password");
  expect(screen.getByRole("button", { name: "Iniciar sesión" })).toBeEnabled();
});
it("blocks duplicate submissions and allows an explicit resend after 60 seconds", async () => {
  vi.useFakeTimers();
  render(<LoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Entrar con enlace por correo" }));
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: "owner@example.test" } });
  const form = screen.getByRole("button", { name: "Enviar enlace de acceso" }).closest("form")!;
  await act(async () => { fireEvent.submit(form); fireEvent.submit(form); });
  expect(requestLink).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.submit(form); });
  expect(requestLink).toHaveBeenCalledTimes(1);
  await act(async () => { vi.advanceTimersByTime(59_000); });
  expect(screen.getByRole("button", { name: "Volver a enviar en 1s" })).toBeDisabled();
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(screen.getByRole("button", { name: "Enviar enlace de acceso" })).toBeEnabled();
  expect(requestLink).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.submit(form); });
  expect(requestLink).toHaveBeenCalledTimes(2);
});

it("does not advertise unconfigured email or GitHub access", () => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_EMAIL_LINK_ENABLED", "false");
  render(<LoginPage />);
  expect(screen.getByLabelText(/^Contraseña/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Entrar con enlace por correo" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Continuar con GitHub" })).toBeNull();
});
it("starts GitHub without submitting credentials or sending email", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_GITHUB_ENABLED", "true");
  github.mockResolvedValue({ error: null });
  render(<LoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Continuar con GitHub" }));
  await waitFor(() => expect(github).toHaveBeenCalledWith(window.location.origin));
  expect(signIn).not.toHaveBeenCalled();
  expect(requestLink).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Continuar con GitHub" })).toBeDisabled();
});
it("allows retry after GitHub fails without exposing provider errors", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_GITHUB_ENABLED", "true");
  github.mockRejectedValue(new Error("private provider detail"));
  render(<LoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Continuar con GitHub" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No se pudo conectar con GitHub"));
  expect(screen.getByRole("alert")).not.toHaveTextContent("private provider detail");
  expect(screen.getByRole("button", { name: "Continuar con GitHub" })).toBeEnabled();
});
