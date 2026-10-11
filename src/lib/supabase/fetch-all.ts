interface Page<T> { data: T[] | null; error: { message: string; code?: string } | null }

/**
 * PostgREST caps every response (1000 rows by default). Reads that must be complete page
 * through `.range()` until a short page, bounded by `maxRows` so a runaway table cannot exhaust memory.
 */
export async function fetchAllRows<T>(page: (from: number, to: number) => PromiseLike<Page<T>>, pageSize = 1000, maxRows = 10000): Promise<Page<T>> {
  // The first two pages are requested together: most reads fit in two, so this saves a round trip.
  const [first, second] = await Promise.all([page(0, pageSize - 1), pageSize < maxRows ? page(pageSize, Math.min(2 * pageSize, maxRows) - 1) : null]);
  if (first.error) return { data: null, error: first.error };
  const rows: T[] = [...(first.data ?? [])];
  if (!first.data || first.data.length < pageSize || !second) return { data: rows, error: null };
  if (second.error) return { data: null, error: second.error };
  rows.push(...(second.data ?? []));
  if (!second.data || second.data.length < pageSize) return { data: rows, error: null };
  for (let from = 2 * pageSize; from < maxRows; from += pageSize) {
    const { data, error } = await page(from, Math.min(from + pageSize, maxRows) - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return { data: rows, error: null };
}
