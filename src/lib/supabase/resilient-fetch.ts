const RETRYABLE_STATUS_CODES = new Set([502, 503, 504, 520]);
const RETRY_DELAYS_MS = [200, 500, 1_000];

export async function resilientSupabaseFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  const canRetry = method === "GET" || method === "HEAD";
  let response = await fetch(input, init);

  if (!canRetry) return response;

  for (const delayMs of RETRY_DELAYS_MS) {
    if (!RETRYABLE_STATUS_CODES.has(response.status)) return response;

    console.warn("Transient Supabase HTTP failure; retrying request", {
      status: response.status,
      delayMs,
    });
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    response = await fetch(input, init);
  }

  return response;
}
