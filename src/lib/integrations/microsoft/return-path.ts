/** Only same-app application package pages may be used as an OAuth return target (no open redirect). */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value) return null;
  return /^\/applications\/package\/[0-9a-f-]{36}$/i.test(value) ? value : null;
}
