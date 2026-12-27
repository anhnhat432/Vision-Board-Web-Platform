import { CalendarDays, Check, CheckCircle2, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/app/components/ui/button";
import type { TwelveWeekTaskInstance } from "@/app/utils/storage-types";

interface DailyFocusCardProps {
  task: TwelveWeekTaskInstance | null;
  secondaryTasks?: TwelveWeekTaskInstance[];
  completedTasks?: TwelveWeekTaskInstance[];
  goalTitle: string;
  completedCount: number;
  totalCount: number;
  reviewDueToday: boolean;
  completing: boolean;
  onComplete: (taskId: string) => void;
}

export function DailyFocusCard({
  task,
  secondaryTasks = [],
  completedTasks = [],
  completedCount,
  totalCount,
  reviewDueToday,
  completing,
  onComplete,
}: DailyFocusCardProps) {
  const [showAll, setShowAll] = useState(false);

  const visibleSecondary = showAll ? secondaryTasks : secondaryTasks.slice(0, 3);
  const visibleCompleted = showAll ? completedTasks : completedTasks.slice(0, 1);
  const hiddenCount = showAll
    ? 0
    : Math.max(0, secondaryTasks.length - visibleSecondary.length) +
      Math.max(0, completedTasks.length - visibleCompleted.length);

  if (task) {
    return (
      <section
        data-testid="dashboard-primary-action-card"
        data-tour-id="dashboard-next-card"
        className="flex flex-col gap-3.5"
        aria-labelledby="dashboard-today-list-title"
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="dashboard-today-list-title"
              className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]"
            >
              Việc hôm nay
            </h2>
            <p className="mt-0.5 text-[15px] text-app-ink-muted">
              Xong {completedCount} trên {totalCount}
            </p>
          </div>
          <Link to="/12-week-system?tab=today" className="text-[15px] font-semibold text-app-accent hover:underline">
            Mở Hôm nay
          </Link>
        </div>

        <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
          {/* Primary highlighted task row */}
          <div className="flex min-h-[56px] items-center gap-3.5 bg-app-accent-soft px-4 py-3.5 lg:px-5 lg:py-[15px]">
            <button
              type="button"
              disabled={completing}
              onClick={() => onComplete(task.id)}
              aria-label={`Hoàn thành nhanh: ${task.title}`}
              className="flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 border-app-ink-muted bg-transparent transition-colors hover:border-app-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 disabled:opacity-50"
            />
            <div className="min-w-0 flex-1">
              <div
                data-testid="dashboard-daily-focus"
                className="break-words text-[16px] font-semibold text-app-ink"
              >
                {task.title}
              </div>
              <div className="mt-0.5 text-[14px] text-app-ink-muted">Làm việc này trước</div>
            </div>
            <div className="hidden shrink-0 sm:block">
              <Button
                data-testid="dashboard-primary-mark-done"
                size="sm"
                loading={completing}
                aria-label={`Đánh dấu xong: ${task.title}`}
                onClick={() => onComplete(task.id)}
              >
                Đánh dấu xong
              </Button>
            </div>
          </div>

          {/* Remaining open tasks */}
          {visibleSecondary.map((item) => (
            <div key={item.id} className="flex min-h-[56px] items-center gap-3.5 px-4 py-3.5 lg:px-5 lg:py-[15px]">
              <button
                type="button"
                disabled={completing}
                onClick={() => onComplete(item.id)}
                aria-label={`Đánh dấu xong: ${item.title}`}
                className="flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 border-app-ink-muted bg-transparent transition-colors hover:border-app-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 disabled:opacity-50"
              />
              <div className="min-w-0 flex-1">
                <div className="break-words text-[16px] font-semibold text-app-ink">{item.title}</div>
              </div>
            </div>
          ))}

          {/* Completed tasks */}
          {visibleCompleted.map((item) => (
            <div key={item.id} className="flex min-h-[56px] items-center gap-3.5 px-4 py-3.5 lg:px-5 lg:py-[15px]">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
              >
                <Check className="size-3.5" strokeWidth={2.6} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="break-words text-[16px] font-medium text-app-ink-muted line-through">
                  {item.title}
                </div>
              </div>
            </div>
          ))}

          {/* Expand hidden tasks row */}
          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3.5 text-left text-app-ink-muted transition-colors hover:bg-app-bg-subtle lg:px-5 lg:py-[15px]"
            >
              <ChevronDown className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
              <span className="text-[16px] font-medium">Còn {hiddenCount} việc nữa</span>
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  const allDone = totalCount > 0 && completedCount >= totalCount;
  const title = allDone
    ? `Hôm nay đã hoàn thành ${completedCount}/${totalCount}`
    : "Hôm nay không có việc được lên lịch";
  const description = allDone
    ? "Bạn đã khép lại toàn bộ việc được lên lịch hôm nay."
    : "Giữ ngày trống đúng nghĩa hoặc mở tuần để xem việc sắp tới.";

  return (
    <section
      data-testid="dashboard-primary-action-card"
      data-tour-id="dashboard-next-card"
      className="flex flex-col gap-3.5"
      aria-labelledby="dashboard-daily-closure-title"
    >
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]">
          Việc hôm nay
        </h2>
        <Link to="/12-week-system?tab=today" className="text-[15px] font-semibold text-app-accent hover:underline">
          Mở Hôm nay
        </Link>
      </div>

      <div className="flex flex-col items-start gap-4 rounded-[16px] border border-app-line bg-app-surface p-5 lg:p-6">
        <span
          className="flex size-10 items-center justify-center rounded-full bg-app-accent-soft text-app-accent"
          aria-hidden="true"
        >
          {allDone ? <CheckCircle2 className="size-5" /> : <CalendarDays className="size-5" />}
        </span>
        <div>
          <h3
            id="dashboard-daily-closure-title"
            data-testid="dashboard-daily-closure"
            className="font-serif text-[20px] font-bold text-app-ink lg:text-[22px]"
          >
            {title}
          </h3>
          <p className="mt-1 max-w-[48ch] text-[15px] text-app-ink-muted">{description}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/12-week-system?tab=week">{reviewDueToday ? "Đánh giá tuần" : "Xem tuần này"}</Link>
        </Button>
      </div>
    </section>
  );
}
