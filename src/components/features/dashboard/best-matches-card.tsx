
import { getTranslator } from "@/lib/i18n/server";
import { MatchScoreBadge } from "@/components/ui/badge-match-score";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { JobMatchSummary } from "@/lib/demo-data/dashboard";

export async function BestMatchesCard({ matches }: { matches: JobMatchSummary[] }) {
  const t = await getTranslator();
  return (
    <Card size="large">
      <CardHeader>
        <CardTitle>{t("Best job matches")}</CardTitle>
      </CardHeader>
      <ul className="flex flex-col gap-3">
        {matches.map((match) => (
          <li
            key={match.id}
            className="flex items-center justify-between gap-3 rounded-md border border-outline-variant p-3"
          >
            <div className="flex flex-col">
              <span className="text-body-md font-medium text-on-surface">
                {match.title}
              </span>
              <span className="text-body-sm text-on-surface-variant">
                {match.company} · {match.topSkills.join(", ")}
              </span>
            </div>
            <MatchScoreBadge score={match.matchScore} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
