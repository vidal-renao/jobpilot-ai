import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { messagesSince, parseMessage } from "./graph";
afterEach(() => vi.unstubAllGlobals());
const msg = (id: string, at: string) => ({ internetMessageId: id, subject: "s", receivedDateTime: at, from: { emailAddress: { address: "donotreply@jobalert.indeed.com" } }, body: { content: "<a>x</a>" } });
describe("Graph mailbox reader", () => {
  it("ignores malformed items", () => {
    expect(parseMessage(null)).toBeNull();
    expect(parseMessage({ subject: "no id" })).toBeNull();
    expect(parseMessage(msg("<1@x>", "2026-10-11T05:00:00Z"))?.from).toBe("donotreply@jobalert.indeed.com");
  });
  it("follows only Graph nextLinks and respects the cap", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ value: [msg("<1@x>", "2026-10-11T05:00:00Z")], "@odata.nextLink": "https://graph.microsoft.com/v1.0/me/messages?$skip=50" })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ value: [msg("<2@x>", "2026-10-11T06:00:00Z")], "@odata.nextLink": "https://evil.test/steal" })));
    vi.stubGlobal("fetch", fetchMock);
    const result = await messagesSince("token", "2026-10-10T00:00:00Z");
    expect(result.map((m) => m.internetMessageId)).toEqual(["<1@x>", "<2@x>"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain("receivedDateTime+gt+2026-10-10T00%3A00%3A00Z");
  });
  it("surfaces an expired token as revoked consent", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 401 })));
    await expect(messagesSince("t", "2026-10-10T00:00:00Z")).rejects.toThrow("MS_CONSENT_REVOKED");
  });
});
