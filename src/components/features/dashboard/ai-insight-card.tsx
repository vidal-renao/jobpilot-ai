import { Icon } from "@/components/ui/icon";
import type { AiInsight } from "@/lib/demo-data/dashboard";

/**
 * AI insight widget. Per DESIGN_NORMALIZATION_PLAN.md §8, every AI-generated
 * element is explicitly attributed with the `smart_toy`/`auto_awesome` icon
 * + secondary (AI Blue) styling — never presented as indistinguishable from
 * user input. Demo copy only in Phase 2A — no real matching/AI pipeline
 * exists yet (docs/ROADMAP.md Phase 5/6).
 */
export function AiInsightCard({ insight }: { insight: AiInsight }) {
  return (
    <div className="flex gap-3 rounded-xl border border-secondary/40 bg-secondary-container/10 p-6">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-on-secondary">
        <Icon name="smart_toy" className="text-[20px]" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-body-md font-medium text-on-surface">
          {insight.headline}
        </p>
        <p className="text-body-sm text-on-surface-variant">{insight.detail}</p>
      </div>
    </div>
  );
}
