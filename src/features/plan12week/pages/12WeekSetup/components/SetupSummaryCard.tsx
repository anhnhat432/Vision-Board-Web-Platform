import { Target } from "lucide-react";

import { getLifeAreaLabel } from "@/app/utils/storage";

interface SetupSummaryCardProps {
  focusArea: string;
  goalTitle: string;
  isSavingDraft: boolean;
  aspirationalVisionSummary?: string;
}

export function SetupSummaryCard({
  focusArea,
  goalTitle,
  aspirationalVisionSummary,
}: SetupSummaryCardProps) {
  return (
    <section aria-labelledby="twelve-week-setup-title" className="space-y-2">
      <h1 id="twelve-week-setup-title" className="sr-only">
        Tạo kế hoạch 12 tuần
      </h1>

      <div className="flex items-start gap-2.5 rounded-[var(--app-radius-control)] border border-app-accent/15 bg-app-accent-soft px-3.5 py-2.5 text-[13px] text-app-ink-soft">
        <Target className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="leading-snug">
            <span className="font-semibold text-app-accent">Mục tiêu 12 tuần</span>
            <span className="mx-1.5 text-app-ink-muted">·</span>
            <span className="text-app-ink-muted">{getLifeAreaLabel(focusArea)}</span>
          </p>
          <p className="mt-0.5 break-words font-medium text-app-ink">{goalTitle}</p>
          {aspirationalVisionSummary ? (
            <p className="mt-1 text-[12px] text-app-ink-muted">
              Chu kỳ này nối tiếp tầm nhìn 3 năm của bạn.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
