import "server-only";

interface SupabaseQueryError {
  code?: string;
  message: string;
}

interface SupabaseQueryResult<T> {
  data: T;
  error: SupabaseQueryError | null;
}

const RETRY_DELAYS_MS = [200, 500, 1_000];

function isTransientSchemaCacheError(error: SupabaseQueryError | null): boolean {
  if (!error) return false;
  const message = error.message.toLowerCase();
  return (
    error.code === "PGRST001" ||
    error.code === "PGRST002" ||
    message.includes("schema cache") ||
    message.includes("retrying")
  );
}

/**
 * Retries the narrow class of transient PostgREST startup/schema-cache
 * failures. Business, validation and authorization errors are returned
 * immediately and are never retried.
 */
export async function withTransientSupabaseRetry<T>(
  operation: () => PromiseLike<SupabaseQueryResult<T>>,
): Promise<SupabaseQueryResult<T>> {
  let result = await operation();

  for (const delayMs of RETRY_DELAYS_MS) {
    if (!isTransientSchemaCacheError(result.error)) return result;

    console.warn("Transient Supabase schema-cache failure; retrying query", {
      code: result.error?.code,
      delayMs,
    });
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    result = await operation();
  }

  return result;
}
