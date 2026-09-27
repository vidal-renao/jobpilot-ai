
import { getTranslator } from "@/lib/i18n/server";
import { MatchScoreBadge } from "@/components/ui/badge-match-score";
import { StatusBadge } from "@/components/ui/badge-status";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { RecentApplicationSummary } from "@/lib/demo-data/dashboard";

export async function RecentApplicationsCard({
  applications,
}: {
  applications: RecentApplicationSummary[];
}) {
  const t = await getTranslator();
  return (
    <Card size="large">
      <CardHeader>
        <CardTitle>{t("Recent applications")}</CardTitle>
      </CardHeader>
      {applications.length === 0 ? (
        <EmptyState
          icon="assignment"
          heading={t("No applications yet")}
          body={t("Once you apply to a job, it will show up here with its status and match score.")}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-label-caps text-on-surface-variant">
                <th className="pb-2 font-medium">{t("Position")}</th>
                <th className="pb-2 font-medium">{t("Status")}</th>
                <th className="pb-2 font-medium">{t("Match")}</th>
                <th className="pb-2 font-medium">{t("Applied")}</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((application) => (
                <tr
                  key={application.id}
                  className="border-t border-outline-variant"
                >
                  <td className="py-3">
                    <div className="flex flex-col">
                      <span className="text-body-md font-medium text-on-surface">
                        {application.position}
                      </span>
                      <span className="text-body-sm text-on-surface-variant">
                        {application.company}
                      </span>
                    </div>
                  </td>
                  <td className="py-3">
                    <StatusBadge status={application.status} />
                  </td>
                  <td className="py-3">
                    <MatchScoreBadge score={application.matchScore} />
                  </td>
                  <td className="py-3 text-body-sm text-on-surface-variant">
                    {application.appliedOn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
