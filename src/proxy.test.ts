import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_LOCALE } from "@/lib/i18n/core";
const update = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/proxy", () => ({ updateSession: update }));
import { proxy } from "./proxy";
beforeEach(() => { update.mockReset(); update.mockResolvedValue(NextResponse.next()); });
describe("explicit language entry links", () => {
  it("defaults new visits to English", () => { expect(DEFAULT_LOCALE).toBe("en"); });
  it("sets the locale before rendering while preserving other query parameters", async () => {
    const response = await proxy(new NextRequest("https://example.test/install?lang=en&source=portfolio"));
    expect(response.headers.get("location")).toBe("https://example.test/install?source=portfolio");
    expect(response.cookies.get("jobpilot-locale")?.value).toBe("en");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(update).not.toHaveBeenCalled();
  });
  it("keeps auth enforcement on the following request", async () => {
    await proxy(new NextRequest("https://example.test/jobs")); expect(update).toHaveBeenCalledOnce();
  });
  it.each(["/install?lang=xx", "/auth/callback?lang=en", "/api/account/export?lang=en"])("does not redirect unsupported or service routes: %s", async url => {
    await proxy(new NextRequest("https://example.test" + url)); expect(update).toHaveBeenCalledOnce();
  });
});
