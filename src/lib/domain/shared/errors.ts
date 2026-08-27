/** Typed domain error — never let raw Supabase/Postgres errors leak to the UI
 * layer (docs/ARCHITECTURE.md §7). */
export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "unauthenticated"
      | "not_found"
      | "validation_failed"
      | "db_error" = "db_error",
  ) {
    super(message);
    this.name = "DomainError";
  }
}
