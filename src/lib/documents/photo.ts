import "server-only";

export interface Photo { data: Buffer; type: "jpg" | "png" }
const MAX_BYTES = 2_000_000;

/** Fetch the CV photo (https only, no redirects, 5 s, 2 MB, JPEG/PNG). Missing photo → null, never an error. */
export async function loadPhoto(url: string | null): Promise<Photo | null> {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.port || parsed.username || /^\d+(\.\d+){3}$/.test(parsed.hostname)) return null;
    const response = await fetch(parsed, { redirect: "error", signal: AbortSignal.timeout(5_000), next: { revalidate: 86_400 } });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    const kind = type.includes("png") ? "png" : type.includes("jpeg") || type.includes("jpg") ? "jpg" : null;
    if (!kind) return null;
    const data = Buffer.from(await response.arrayBuffer());
    return data.length > 0 && data.length <= MAX_BYTES ? { data, type: kind } : null;
  } catch {
    return null;
  }
}
