import { describe, expect, it, vi } from "vitest";

import { DomainError } from "./errors";

describe("DomainError", () => {
  it("does not expose database details to callers", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new DomainError("relation secret_table does not exist");

    expect(error.message).toBe(
      "No pudimos completar la operación. Inténtalo de nuevo.",
    );
    expect(error.internalMessage).toBe("relation secret_table does not exist");
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });

  it("keeps safe validation messages", () => {
    const error = new DomainError(
      "El dato introducido no es válido.",
      "validation_failed",
    );

    expect(error.message).toBe("El dato introducido no es válido.");
    expect(error.internalMessage).toBeUndefined();
  });
});
