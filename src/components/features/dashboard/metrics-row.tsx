import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import type { DashboardMetrics } from "@/lib/demo-data/dashboard";

interface Metric {
  label: string;
  value: number | string;
  icon: string;
}

/** Applications / Interviews / Average Match / Active Profiles metric cards
 * — docs/STITCH_DESIGN_INVENTORY.md §1. */
export function MetricsRow({ metrics }: { metrics: DashboardMetrics }) {
  const items: Metric[] = [
    { label: "Applications", value: metrics.applications, icon: "assignment" },
    { label: "Interviews", value: metrics.interviews, icon: "forum" },
    { label: "Average Match", value: `${metrics.averageMatch}%`, icon: "equalizer" },
    { label: "Active Profiles", value: metrics.activeProfiles, icon: "group" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label} className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
            <Icon name={item.icon} className="text-[20px]" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="text-headline-md font-semibold text-on-surface">
              {item.value}
            </span>
            <span className="text-body-sm text-on-surface-variant">
              {item.label}
            </span>
          </div>
        </Card>
      ))}
    </div>
  );
}
