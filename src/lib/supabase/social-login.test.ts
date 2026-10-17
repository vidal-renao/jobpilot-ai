import { expect, it, vi } from "vitest";
const { oauth } = vi.hoisted(() => ({ oauth: vi.fn() }));
vi.mock("./client", () => ({ createClient: () => ({ auth: { signInWithOAuth: oauth } }) }));
import { signInWithGitHub } from "./social-login";
it("requests only identity email access and a fixed callback", async () => {
  oauth.mockResolvedValue({ error: null });
  await signInWithGitHub("https://jobpilot.example");
  expect(oauth).toHaveBeenCalledWith({ provider: "github", options: { scopes: "user:email", redirectTo: "https://jobpilot.example/auth/callback" } });
});
