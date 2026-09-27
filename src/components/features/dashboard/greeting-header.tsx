
import { getTranslator } from "@/lib/i18n/server";
export interface GreetingHeaderProps {
  displayName: string;
}

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Dashboard greeting/header section — docs/STITCH_DESIGN_INVENTORY.md §1. */
export async function GreetingHeader({ displayName }: GreetingHeaderProps) {
  const t = await getTranslator();
  // Demo-only: computed client-render-time: fine for a static shell page,
  // not used for anything security- or data-sensitive.
  const greeting = greetingForHour(new Date().getHours());

  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-headline-lg font-semibold text-on-surface">
        {greeting}, {displayName}
      </h1>
      <p className="text-body-md text-on-surface-variant">{t("Here&apos;s your job search overview.")}</p>
    </div>
  );
}
