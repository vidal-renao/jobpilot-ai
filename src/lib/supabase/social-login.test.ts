import { expect, it, vi } from "vitest";
const { oauth } = vi.hoisted(() => ({ oauth: vi.fn() }));
vi.mock("./client", () => ({ createClient: () => ({ auth: { signInWithOAuth: oauth } }) }));
import { signInWithGitHub, signInWithGoogle } from "./social-login";
it("uses Google identity scopes, account choice and the fixed JobPilot callback", async () => {
  oauth.mockResolvedValue({ error: null });
  await signInWithGoogle("https://jobpilot.example");
  expect(oauth).toHaveBeenCalledWith({ provider: "google", options: {
    scopes: "openid email profile", redirectTo: "https://jobpilot.example/auth/callback",
    queryParams: { prompt: "select_account" },
  } });
});
it("requests only identity email access and a fixed callback", async () => {
  oauth.mockResolvedValue({ error: null });
  await signInWithGitHub("https://jobpilot.example");
  expect(oauth).toHaveBeenCalledWith({ provider: "github", options: { scopes: "user:email", redirectTo: "https://jobpilot.example/auth/callback" } });
});
