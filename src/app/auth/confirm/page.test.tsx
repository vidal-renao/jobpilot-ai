import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const { complete } = vi.hoisted(() => ({ complete: vi.fn() }));
vi.mock("@/lib/supabase/email-link", () => ({ completeEmailSignIn: complete }));
import ConfirmEmailPage from "./page";
beforeEach(() => { vi.clearAllMocks(); window.history.replaceState({}, "", "/auth/confirm#type=magiclink&access_token=fixture"); });
it("clears URL credentials before verification and starts only once under StrictMode", async () => {
  complete.mockImplementation(async () => { expect(window.location.hash).toBe(""); return false; });
  render(<StrictMode><ConfirmEmailPage /></StrictMode>);
  expect(await screen.findByRole("alert")).toHaveTextContent("El enlace no es válido");
  expect(complete).toHaveBeenCalledOnce();
  expect(complete).toHaveBeenCalledWith("#type=magiclink&access_token=fixture");
});
it("handles a network failure without displaying tokens or raw errors", async () => {
  complete.mockRejectedValue(new Error("private upstream details"));
  render(<ConfirmEmailPage />);
  expect(await screen.findByRole("alert")).not.toHaveTextContent("private upstream details");
  expect(screen.getByRole("link", { name: "Volver al acceso" })).toHaveAttribute("href", "/login");
});
