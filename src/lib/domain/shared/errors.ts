/** Typed domain error — never let raw Supabase/Postgres errors leak to the UI
 * layer (docs/ARCHITECTURE.md §7). */
export class DomainError extends Error {
  public readonly internalMessage?: string;

  constructor(
    message: string,
    public readonly code:
      | "unauthenticated"
      | "not_found"
      | "validation_failed"
      | "db_error" = "db_error",
  ) {
    const isDatabaseError = code === "db_error";
    super(
      isDatabaseError
        ? "No pudimos completar la operación. Inténtalo de nuevo."
        : message,
    );
    this.name = "DomainError";
    this.internalMessage = isDatabaseError ? message : undefined;

    if (isDatabaseError) {
      console.error("Domain database operation failed", { message });
    }
  }
}
