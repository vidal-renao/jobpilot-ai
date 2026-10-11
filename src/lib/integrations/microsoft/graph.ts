import "server-only";

const MAX_BODY = 1_500_000;

export interface GraphMessage {
  internetMessageId: string;
  from: string;
  subject: string;
  html: string;
  receivedAt: string;
}

const GRAPH = "https://graph.microsoft.com/v1.0";

interface RawMessage {
  internetMessageId?: unknown;
  subject?: unknown;
  receivedDateTime?: unknown;
  from?: { emailAddress?: { address?: unknown } };
  body?: { content?: unknown };
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

export function parseMessage(raw: unknown): GraphMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as RawMessage;
  const id = text(item.internetMessageId).slice(0, 300);
  if (!id) return null;
  return {
    internetMessageId: id,
    from: text(item.from?.emailAddress?.address),
    subject: text(item.subject).slice(0, 1000),
    html: text(item.body?.content).slice(0, MAX_BODY),
    receivedAt: text(item.receivedDateTime),
  };
}

async function graphGet(accessToken: string, url: string) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}`, Prefer: 'outlook.body-content-type="html"' },
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  if (response.status === 401) throw new Error("MS_CONSENT_REVOKED");
  if (!response.ok) throw new Error("MS_GRAPH_REQUEST_FAILED");
  return (await response.json()) as Record<string, unknown>;
}

export async function mailboxAddress(accessToken: string): Promise<string> {
  const me = await graphGet(accessToken, `${GRAPH}/me?$select=mail,userPrincipalName`);
  const address = (typeof me.mail === "string" && me.mail) || (typeof me.userPrincipalName === "string" && me.userPrincipalName) || "";
  if (!/^[^@\s]+@[^@\s]+$/.test(address)) throw new Error("MS_ACCOUNT_UNREADABLE");
  return address.toLowerCase();
}

/** Messages received after `since` (oldest first), bounded to `max` items across pages. */
export async function messagesSince(accessToken: string, since: string, max = 400): Promise<GraphMessage[]> {
  const params = new URLSearchParams({
    $filter: `receivedDateTime gt ${since}`,
    $orderby: "receivedDateTime asc",
    $select: "internetMessageId,from,subject,body,receivedDateTime",
    $top: "50",
  });
  let next: string | null = `${GRAPH}/me/messages?${params.toString()}`;
  const messages: GraphMessage[] = [];
  while (next && messages.length < max) {
    const page = await graphGet(accessToken, next);
    for (const raw of Array.isArray(page.value) ? page.value : []) {
      const item = parseMessage(raw);
      if (item) messages.push(item);
    }
    const link = page["@odata.nextLink"];
    next = typeof link === "string" && link.startsWith(`${GRAPH}/`) ? link : null;
  }
  return messages.slice(0, max);
}
