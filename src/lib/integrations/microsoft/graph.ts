import "server-only";

const MAX_BODY = 1_500_000;

export interface GraphMessage {
  /** Graph id (mailbox-local), needed to fetch a body later. */
  id: string;
  internetMessageId: string;
  from: string;
  subject: string;
  html: string;
  receivedAt: string;
  /** Recipient addresses (used to recognise applications sent from the connected mailbox). */
  to: string[];
  /** Validated Outlook link; message content is never rendered as HTML. */
  webLink?: string | null;
}

export function safeOutlookLink(value: string): string | null {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && ["outlook.live.com","outlook.office.com","outlook.office365.com"].includes(url.hostname) ? url.toString() : null; } catch { return null; }
}

const GRAPH = "https://graph.microsoft.com/v1.0";

interface RawMessage {
  id?: unknown;
  internetMessageId?: unknown;
  subject?: unknown;
  receivedDateTime?: unknown;
  from?: { emailAddress?: { address?: unknown } };
  toRecipients?: { emailAddress?: { address?: unknown } }[];
  body?: { content?: unknown };
  webLink?: unknown;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

export function parseMessage(raw: unknown): GraphMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as RawMessage;
  const id = text(item.internetMessageId).slice(0, 300);
  if (!id) return null;
  return {
    id: text(item.id).slice(0, 500),
    webLink: safeOutlookLink(text(item.webLink)),
    internetMessageId: id,
    from: text(item.from?.emailAddress?.address),
    subject: text(item.subject).slice(0, 1000),
    html: text(item.body?.content).slice(0, MAX_BODY),
    receivedAt: text(item.receivedDateTime),
    to: (Array.isArray(item.toRecipients) ? item.toRecipients : []).map((r) => text(r?.emailAddress?.address).toLowerCase()).filter(Boolean).slice(0, 20),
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
export async function messagesSince(accessToken: string, since: string, max = 400, withBody = true, newestFirst = false): Promise<GraphMessage[]> {
  const params = new URLSearchParams({
    $filter: `receivedDateTime gt ${since}`,
    $orderby: newestFirst ? "receivedDateTime desc" : "receivedDateTime asc",
    $select: `id,internetMessageId,from,toRecipients,subject,webLink,${withBody ? "body," : ""}receivedDateTime`,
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

/** Body of one message (HTML), for the few messages that need classification. */
export async function messageBody(accessToken: string, id: string): Promise<string> {
  if (!/^[A-Za-z0-9=_\-+/]{10,500}$/.test(id)) throw new Error("MS_GRAPH_REQUEST_FAILED");
  const raw = await graphGet(accessToken, `${GRAPH}/me/messages/${encodeURIComponent(id)}?$select=body`);
  const body = (raw.body as { content?: unknown } | undefined)?.content;
  return typeof body === "string" ? body.slice(0, MAX_BODY) : "";
}

export interface OutgoingAttachment { name: string; contentType: string; data: Buffer }
export interface OutgoingMail { to: string; subject: string; body: string; attachments: OutgoingAttachment[] }

/** Graph accepts up to ~4 MB per sendMail request with inline attachments. */
export const MAX_SEND_BYTES = 3_500_000;

/**
 * Sends one message from the signed-in mailbox (delegated Mail.Send). Only called after the user
 * reviewed recipient, subject, text and attachments and confirmed. Saved to Sent Items.
 */
export async function sendMail(accessToken: string, mail: OutgoingMail) {
  const size = mail.attachments.reduce((total, file) => total + file.data.byteLength, 0);
  if (size > MAX_SEND_BYTES) throw new Error("MS_SEND_TOO_LARGE");
  const response = await fetch(`${GRAPH}/me/sendMail`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        subject: mail.subject,
        body: { contentType: "Text", content: mail.body },
        toRecipients: [{ emailAddress: { address: mail.to } }],
        attachments: mail.attachments.map((file) => ({
          "@odata.type": "#microsoft.graph.fileAttachment", name: file.name, contentType: file.contentType, contentBytes: file.data.toString("base64"),
        })),
      },
      saveToSentItems: true,
    }),
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (response.status === 401) throw new Error("MS_CONSENT_REVOKED");
  if (response.status === 403) throw new Error("MS_SEND_FORBIDDEN");
  if (!response.ok) throw new Error("MS_SEND_FAILED");
}
