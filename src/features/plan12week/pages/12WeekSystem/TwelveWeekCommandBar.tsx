import type { ReactNode } from "react";

import { InlineGoalTitleEdit } from "@/app/components/twelve-week/InlineGoalTitleEdit";
import { formatCalendarDate } from "@/app/utils/storage";
import type { Goal, PricingPlanCode, TwelveWeekSystem } from "@/app/utils/storage-types";

export interface TwelveWeekCommandBarProps {
  activeGoal: Goal;
  system: TwelveWeekSystem;
  activePlanCode: PricingPlanCode;
  currentWeek: number;
  currentWeekRange?: { start: string; end: string } | null;
  syncBadgeClassName: string;
  syncBadgeLabel: string;
  weekCompletion: { completed: number; total: number; percent: number };
  todayCompletedCount: number;
  todayRemainingCount: number;
  reviewDueToday: boolean;
  onPrimaryAction: () => void;
  onOpenGoals: () => void;
  onExit: () => void;
  onRenameGoal?: (title: string) => void | Promise<void>;
  goalSwitcher?: ReactNode;
  guideControl?: ReactNode;
}

function formatShortDayMonth(dateStr: string): string {
  const formatted = formatCalendarDate(dateStr);
  // Strip trailing year (e.g. "21/12/2026" -> "21/12") when valid
  const parts = formatted.split("/");
  if (parts.length >= 2) return `${parts[0]}/${parts[1]}`;
  return formatted;
}

export function TwelveWeekCommandBar({
  activeGoal,
  system,
  currentWeek,
  currentWeekRange,
  onRenameGoal,
  goalSwitcher,
}: TwelveWeekCommandBarProps) {
  const boundedCurrentWeek = Math.min(Math.max(currentWeek, 1), Math.max(system.totalWeeks, 1));
  const rangeCopy = currentWeekRange
    ? `, từ ${formatShortDayMonth(currentWeekRange.start)} đến ${formatShortDayMonth(currentWeekRange.end)}`
    : "";

  return (
    <header
      data-testid="twelve-week-command-bar"
      id="twelve-week-header-card"
      className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="min-w-0 flex-1">
        <InlineGoalTitleEdit
          title={activeGoal.title}
          fallbackTitle="Kế hoạch 12 tuần"
          onSave={onRenameGoal}
          headingLevel={1}
          titleClassName="break-words font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]"
          inputClassName="h-auto min-h-12 rounded-[12px] border-app-line-strong bg-app-surface px-3.5 py-2 font-serif text-[24px] font-bold text-app-ink lg:text-[32px]"
        />
        <p className="mt-2 text-[16px] text-app-ink-muted">
          Tuần {boundedCurrentWeek} trên {system.totalWeeks}
          {rangeCopy}
        </p>
      </div>

      {goalSwitcher ? <div className="shrink-0">{goalSwitcher}</div> : null}
    </header>
  );
}
