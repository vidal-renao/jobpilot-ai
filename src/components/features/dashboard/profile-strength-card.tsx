
import { getTranslator } from "@/lib/i18n/server";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import type { ProfileStrength } from "@/lib/demo-data/dashboard";

export async function ProfileStrengthCard({ strength }: { strength: ProfileStrength }) {
  const t = await getTranslator();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Profile strength")}</CardTitle>
        <span className="text-headline-md font-semibold text-on-tertiary-container">
          {strength.percent}%
        </span>
      </CardHeader>
      <div
        role="progressbar"
        aria-valuenow={strength.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t("Profile strength")}
        className="mb-4 h-2 w-full overflow-hidden rounded-full bg-surface-container-high"
      >
        <div
          className="h-full rounded-full bg-tertiary-fixed"
          style={{ width: `${strength.percent}%` }}
        />
      </div>
      <ul className="flex flex-col gap-2">
        {strength.suggestions.map((suggestion) => (
          <li
            key={suggestion}
            className="flex items-start gap-2 text-body-sm text-on-surface-variant"
          >
            <Icon
              name="arrow_forward"
              className="mt-0.5 text-[16px] text-secondary"
              aria-hidden
            />
            {suggestion}
          </li>
        ))}
      </ul>
    </Card>
  );
}
