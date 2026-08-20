export interface SectionHeaderProps {
  title: string;
  description?: string;
}

/** Reused across detail/editor pages — DESIGN_NORMALIZATION_PLAN.md §1 pattern. */
export function SectionHeader({ title, description }: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-headline-md font-bold text-on-surface">{title}</h2>
      {description && (
        <p className="text-body-md text-on-surface-variant">{description}</p>
      )}
    </div>
  );
}
