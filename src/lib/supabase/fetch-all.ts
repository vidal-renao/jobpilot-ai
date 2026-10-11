interface Page<T> { data: T[] | null; error: { message: string; code?: string } | null }

/**
 * PostgREST caps every response (1000 rows by default). Reads that must be complete page
 * through `.range()` until a short page, bounded by `maxRows` so a runaway table cannot exhaust memory.
 */
export async function fetchAllRows<T>(page: (from: number, to: number) => PromiseLike<Page<T>>, pageSize = 1000, maxRows = 10000): Promise<Page<T>> {
  const rows: T[] = [];
  for (let from = 0; from < maxRows; from += pageSize) {
    const { data, error } = await page(from, Math.min(from + pageSize, maxRows) - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return { data: rows, error: null };
}
