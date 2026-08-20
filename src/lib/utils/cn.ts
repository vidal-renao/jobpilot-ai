/** Joins conditional class names. Deliberately not a Tailwind-merge library —
 * this phase's components don't need conflict-resolving merges yet. */
export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}
