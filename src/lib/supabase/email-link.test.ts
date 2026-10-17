import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInWithOtp, setSession, getUser, plainClient, browserClient } = vi.hoisted(() => ({
  signInWithOtp: vi.fn(), setSession: vi.fn(), getUser: vi.fn(), plainClient: vi.fn(), browserClient: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: plainClient }));
vi.mock("./client", () => ({ createClient: browserClient }));
import { completeEmailSignIn, requestEmailSignIn } from "./email-link";

beforeEach(() => {
  vi.clearAllMocks();
  plainClient.mockReturnValue({ auth: { signInWithOtp, getUser } });
  browserClient.mockReturnValue({ auth: { setSession } });
  signInWithOtp.mockResolvedValue({ error: null });
  setSession.mockResolvedValue({ error: null });
  getUser.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
});

describe("passwordless access on shared Auth", () => {
  it("requests an existing-user link without persisting a second session or using recovery", async () => {
    await requestEmailSignIn(" owner@example.test ", "https://jobpilot.example.test");
    expect(signInWithOtp).toHaveBeenCalledWith({ email: "owner@example.test", options: {
      shouldCreateUser: false, emailRedirectTo: "https://jobpilot.example.test/auth/confirm",
    } });
    expect(plainClient.mock.calls[0][2].auth).toEqual({ flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false });
    expect(browserClient).not.toHaveBeenCalled();
  });
  it.each(["", "#error=access_denied", "#type=recovery&access_token=a&refresh_token=b", "#type=magiclink&access_token=a"])("rejects missing, expired and recovery links: %s", async (fragment) => {
    expect(await completeEmailSignIn(fragment)).toBe(false);
    expect(browserClient).not.toHaveBeenCalled();
  });
  it("validates the user with Auth before creating the cookie session", async () => {
    expect(await completeEmailSignIn("#type=magiclink&access_token=fixture-access&refresh_token=fixture-refresh")).toBe(true);
    expect(setSession).toHaveBeenCalledWith({ access_token: "fixture-access", refresh_token: "fixture-refresh" });
    expect(getUser).toHaveBeenCalledOnce();
    expect(getUser).toHaveBeenCalledWith("fixture-access");
    expect(getUser.mock.invocationCallOrder[0]).toBeLessThan(browserClient.mock.invocationCallOrder[0]);
    expect(plainClient.mock.calls[0][2].auth.persistSession).toBe(false);
  });
  it("does not accept a rejected session", async () => {
    setSession.mockResolvedValue({ error: { code: "invalid_token" } });
    expect(await completeEmailSignIn("#type=magiclink&access_token=a&refresh_token=b")).toBe(false);
    expect(getUser).toHaveBeenCalledOnce();
  });
  it("does not accept a session whose user cannot be validated", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { code: "session_not_found" } });
    expect(await completeEmailSignIn("#type=magiclink&access_token=a&refresh_token=b")).toBe(false);
    expect(browserClient).not.toHaveBeenCalled();
    expect(setSession).not.toHaveBeenCalled();
  });
  it("does not alter cookies when user verification throws", async () => {
    getUser.mockRejectedValue(new Error("network unavailable"));
    expect(await completeEmailSignIn("#type=magiclink&access_token=a&refresh_token=b")).toBe(false);
    expect(browserClient).not.toHaveBeenCalled();
    expect(setSession).not.toHaveBeenCalled();
  });
});
