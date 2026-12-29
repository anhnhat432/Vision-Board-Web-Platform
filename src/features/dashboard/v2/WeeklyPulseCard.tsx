import { AlertTriangle, CalendarCheck2 } from "lucide-react";
import { Link, useInRouterContext } from "react-router";
import { Button } from "@/app/components/ui/button";
import type { TwelveWeekTaskInstance } from "@/app/utils/storage-types";

interface DaySlot {
  label: string;
  done: number;
  total: number;
  isToday: boolean;
}

interface WeeklyPulseCardProps {
  currentWeek: number;
  totalWeeks: number;
  completedCount: number;
  totalCount: number;
  percent: number;
  overdueOpenCount: number;
  reviewDueToday: boolean;
  weekTasks?: TwelveWeekTaskInstance[];
  todayDateKey?: string;
}

const DAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

function buildSevenDaySlots(weekTasks: TwelveWeekTaskInstance[], todayDateKey?: string): DaySlot[] {
  const today = todayDateKey ? new Date(`${todayDateKey}T00:00:00`) : new Date();
  const jsDay = today.getDay(); // 0=Sun..6=Sat
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1;

  const counts = DAY_LABELS.map((label, idx) => ({
    label,
    done: 0,
    total: 0,
    isToday: idx === todayIdx,
  }));

  for (const task of weekTasks) {
    if (!task.scheduledDate) continue;
    const d = new Date(`${task.scheduledDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) continue;
    const dayIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;
    if (counts[dayIdx]) {
      counts[dayIdx].total += 1;
      if (task.completed) counts[dayIdx].done += 1;
    }
  }

  return counts;
}

export function WeeklyPulseCard({
  currentWeek,
  completedCount,
  totalCount,
  percent,
  overdueOpenCount,
  reviewDueToday,
  weekTasks = [],
  todayDateKey,
}: WeeklyPulseCardProps) {
  const inRouter = useInRouterContext();
  const safePercent = Number.isFinite(percent) ? Math.max(0, Math.min(100, Math.round(percent))) : 0;
  const slots = buildSevenDaySlots(weekTasks, todayDateKey);

  return (
    <section
      data-tour-id="dashboard-plan-card"
      className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6"
      aria-labelledby="dashboard-weekly-pulse-title"
    >
      <div className="flex items-end justify-between gap-3">
        <h2
          id="dashboard-weekly-pulse-title"
          className="font-serif text-[20px] font-bold leading-snug tracking-[-0.01em] text-app-ink lg:text-[22px]"
        >
          Tuần này
        </h2>
        <strong className="text-[15px] font-semibold tabular-nums text-app-ink">
          {completedCount}/{totalCount} việc
        </strong>
      </div>

      {/* 7-day vertical bar chart matching .days in design-mockup */}
      <div
        className="flex gap-2"
        role="img"
        aria-label={`Tiến độ 7 ngày trong tuần ${currentWeek}: ${completedCount} trên ${totalCount} việc (${safePercent}%)`}
      >
        {slots.map((slot) => {
          const fillHeight = slot.total > 0 && slot.done > 0 ? Math.max(8, Math.round((slot.done / slot.total) * 52)) : 0;
          return (
            <div
              key={slot.label}
              className={`flex flex-1 flex-col items-center gap-1.5 text-[14px] ${
                slot.isToday ? "font-bold text-app-ink" : "text-app-ink-muted"
              }`}
            >
              <span>{slot.label}</span>
              <span
                aria-hidden="true"
                className="flex h-[52px] w-4 items-end overflow-hidden rounded-[8px] bg-app-line"
              >
                {fillHeight > 0 ? (
                  <span
                    className="block w-4 rounded-[8px] bg-app-accent"
                    style={{ height: `${fillHeight}px` }}
                  />
                ) : null}
              </span>
              <span className="tabular-nums text-[13px]">{slot.total > 0 ? `${slot.done}/${slot.total}` : "0"}</span>
            </div>
          );
        })}
      </div>

      <p className="text-[14px] leading-normal text-app-ink-muted">
        Tuần {currentWeek}: đã xong <span>{safePercent}%</span> ({completedCount}/{totalCount} việc).
      </p>

      {overdueOpenCount > 0 || reviewDueToday ? (
        <div className="space-y-1.5 text-[13px] font-medium">
          {overdueOpenCount > 0 ? (
            <p className="flex items-center gap-2 rounded-[10px] bg-[var(--app-status-warning-soft)] px-3 py-2 text-app-status-warning">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              {overdueOpenCount} việc đang trễ
            </p>
          ) : null}
          {reviewDueToday ? (
            <p className="flex items-center gap-2 rounded-[10px] bg-app-accent-soft px-3 py-2 text-app-accent">
              <CalendarCheck2 className="size-4 shrink-0" aria-hidden="true" />
              Đánh giá tuần đến hạn
            </p>
          ) : null}
        </div>
      ) : null}

      {inRouter ? (
        <Button variant="outline" size="sm" asChild className="w-full">
          <Link to="/12-week-system?tab=week">
            {safePercent < 50 ? "Giảm tải tuần này" : "Xem tuần này"}
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" asChild className="w-full">
          <a href="/12-week-system?tab=week">
            {safePercent < 50 ? "Giảm tải tuần này" : "Xem tuần này"}
          </a>
        </Button>
      )}
    </section>
  );
}
