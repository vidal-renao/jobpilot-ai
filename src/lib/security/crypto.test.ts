import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { encryptSecret, decryptSecret } from "./crypto";
afterEach(() => vi.unstubAllEnvs());
describe("token encryption", () => {
  it("round-trips and binds ciphertext to its context", () => {
    vi.stubEnv("TOKEN_ENCRYPTION_KEY", "a".repeat(64));
    const sealed = encryptSecret("refresh-token", "mail:u1:a@hotmail.com");
    expect(sealed).not.toContain("refresh-token");
    expect(decryptSecret(sealed, "mail:u1:a@hotmail.com")).toBe("refresh-token");
    expect(() => decryptSecret(sealed, "mail:u2:a@hotmail.com")).toThrow();
    const [v, iv, tag, data] = sealed.split(".");
    const flipped = data.slice(0, -2) + (data.at(-2) === "A" ? "B" : "A") + data.at(-1);
    expect(() => decryptSecret([v, iv, tag, flipped].join("."), "mail:u1:a@hotmail.com")).toThrow();
    expect(encryptSecret("x")).not.toBe(encryptSecret("x"));
  });
  it("fails closed without a valid key", () => {
    vi.stubEnv("TOKEN_ENCRYPTION_KEY", "short");
    expect(() => encryptSecret("x")).toThrow("TOKEN_ENCRYPTION_KEY");
  });
});
