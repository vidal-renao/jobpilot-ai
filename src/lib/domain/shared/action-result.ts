export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; fieldErrors?: Record<string, string[]> };

export function actionOk<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function actionError<T>(
  error: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<T> {
  return { success: false, error, fieldErrors };
}

export function actionErrorFromUnknown<T>(
  error: unknown,
  fallback: string,
): ActionResult<T> {
  if (error instanceof DomainError) {
    return actionError(error.message);
  }

  if (error instanceof Error) {
    console.error("Server action failed", {
      name: error.name,
      message: error.message,
    });
  }

  return actionError(fallback);
}
import { DomainError } from "@/lib/domain/shared/errors";
