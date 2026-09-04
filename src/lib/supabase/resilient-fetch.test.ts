import { afterEach, describe, expect, it, vi } from "vitest";

import { resilientSupabaseFetch } from "./resilient-fetch";

describe("resilientSupabaseFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retries transient read failures", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await resilientSupabaseFetch("https://example.test/data");

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never retries writes", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await resilientSupabaseFetch("https://example.test/data", {
      method: "POST",
    });

    expect(response.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
