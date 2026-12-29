import {
  Award,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Circle,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  type LucideIcon,
  Sprout,
  Target,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { TwelveWeekRuler } from "@/app/components/shared/TwelveWeekVisuals";
import { Button } from "@/app/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { cn } from "@/app/components/ui/utils";
import type { Goal, PricingPlanCode } from "@/app/utils/storage";
import {
  getGoalExecutionStats,
  getLifeAreaLabel,
  getTwelveWeekCurrentWeek,
  getTwelveWeekTodayTasks,
  getTwelveWeekWeekCompletion,
} from "@/app/utils/storage";
import { FutureSelfLetter } from "./FutureSelfLetter";
import { getGoalCompletionDetails, getGoalHealthStatus } from "./helpers";

const AREA_ICONS: Record<string, LucideIcon> = {
  Career: Briefcase,
  Finance: Wallet,
  Health: HeartPulse,
  Education: GraduationCap,
  Relationships: Users,
  Family: Home,
  "Personal Growth": Sprout,
  Leisure: Gamepad2,
};

interface GoalCardProps {
  goal: Goal;
  currentPlanCode: PricingPlanCode;
  progress: number;
  isOverdue: boolean;
  isNearDeadline: boolean;
  handleToggleTask: (goalId: string, taskId: string) => void;
  openTwelveWeekCenter: (goalId: string, tab?: "today" | "week") => void;
  setGoalToDelete: (goalId: string) => void;
}

function formatDeadline(deadline: string | undefined): string {
  if (!deadline) return "";
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

export function GoalCard({
  goal,
  progress,
  isOverdue,
  isNearDeadline,
  handleToggleTask,
  openTwelveWeekCenter,
  setGoalToDelete,
}: GoalCardProps) {
  const system = goal.twelveWeekSystem;
  const [isAwardOpen, setIsAwardOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const systemCurrentWeek = system ? getTwelveWeekCurrentWeek(system) : 1;
  const totalWeeks = system ? Math.max(system.totalWeeks, 1) : 12;

  const weekPercents = useMemo(() => {
    if (!system) return [];
    return Array.from({ length: totalWeeks }, (_, index) => {
      const weekNo = index + 1;
      const entry = system.scoreboard.find((item) => item.weekNumber === weekNo);
      if (entry && entry.leadCompletionPercent > 0) return entry.leadCompletionPercent;
      const completion = getTwelveWeekWeekCompletion(system, weekNo);
      return completion.total > 0 ? completion.percent : (entry?.weeklyScore ?? 0);
    });
  }, [system, totalWeeks]);

  const todayTasks = useMemo(() => (system ? getTwelveWeekTodayTasks(system) : []), [system]);
  const openTasks = useMemo(() => {
    if (system) return todayTasks.filter((task) => !task.completed);
    return (goal.tasks || []).filter((task) => !task.completed);
  }, [system, todayTasks, goal.tasks]);

  const completedTasksCount = useMemo(() => {
    if (system) return todayTasks.filter((t) => t.completed).length;
    return (goal.tasks || []).filter((t) => t.completed).length;
  }, [system, todayTasks, goal.tasks]);

  const totalTasksCount = useMemo(() => {
    if (system) return todayTasks.length;
    return (goal.tasks || []).length;
  }, [system, todayTasks, goal.tasks]);

  const completionDetails = useMemo(() => getGoalCompletionDetails(goal), [goal]);
  const executionStats = useMemo(() => getGoalExecutionStats(goal), [goal]);
  const isReviewDueToday = Boolean(system && progress < 100 && executionStats.reviewDueToday);

  const health = useMemo(() => {
    // Ưu tiên: hoàn thành -> trễ hạn -> đến ngày đánh giá -> sắp đến hạn -> đang chậm -> đang đi đều
    const baseHealth = getGoalHealthStatus(goal, progress, isOverdue, isNearDeadline);
    if (progress === 100 || isOverdue || executionStats.reviewDueToday || isNearDeadline) {
      return baseHealth;
    }
    if (system) {
      const currentWeekCompletion = getTwelveWeekWeekCompletion(system, systemCurrentWeek);
      if (currentWeekCompletion.total > 0 && currentWeekCompletion.percent < 50) {
        return {
          label: "Đang chậm",
          bgClass: "bg-app-status-warning/15 text-app-status-warning border border-app-status-warning/30",
        };
      }
    }
    return baseHealth;
  }, [executionStats.reviewDueToday, goal, isNearDeadline, isOverdue, progress, system, systemCurrentWeek]);

  const areaLabel = getLifeAreaLabel(goal.category);
  const deadlineText = formatDeadline(goal.deadline);
  const AreaIcon = AREA_ICONS[goal.category] ?? Target;
  const nextTask = openTasks[0] ?? null;

  const awardDialog = (
    <Dialog open={isAwardOpen} onOpenChange={setIsAwardOpen}>
      <DialogContent className="rounded-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-[20px] font-bold text-app-ink">
            <Award className="size-5 text-app-accent" aria-hidden="true" />
            Vinh danh mục tiêu hoàn thành
          </DialogTitle>
          <DialogDescription className="text-[14px] text-app-ink-muted">
            Bạn đã biến một mục tiêu lớn thành kết quả cụ thể.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <p className="font-serif text-[18px] font-bold text-app-ink">{goal.title}</p>
          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-control border border-app-line bg-app-bg-subtle p-3">
              <p className="text-app-ink-muted">Hoàn thành ngày</p>
              <p className="mt-1 font-semibold text-app-ink">{completionDetails.completedAtStr}</p>
            </div>
            <div className="rounded-control border border-app-line bg-app-bg-subtle p-3">
              <p className="text-app-ink-muted">Việc đã xong</p>
              <p className="mt-1 font-semibold text-app-accent tabular-nums">
                {completionDetails.completedTasks}/{completionDetails.totalTasks} việc
              </p>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" onClick={() => setIsAwardOpen(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // Featured 12-week goal card matching mockup 32
  if (system) {
    return (
      <article
        id={`goal-card-${goal.id}`}
        className="space-y-5 rounded-card border border-app-line bg-app-surface p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="break-words font-serif text-[22px] font-bold leading-snug text-app-ink lg:text-[26px]">
              {goal.title}
            </h2>
            <p className="mt-1 text-[14px] text-app-ink-muted">
              {areaLabel}
              {deadlineText ? `, hạn ${deadlineText}` : ""} ·{" "}
              <span className="font-semibold text-app-ink tabular-nums">{progress}%</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start">
            <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-[12px] font-semibold", health.bgClass)}>
              {health.label}
            </span>
            <button
              type="button"
              onClick={() => setGoalToDelete(goal.id)}
              aria-label={`Xóa mục tiêu ${goal.title}`}
              className="flex size-9 items-center justify-center rounded-full text-app-ink-muted transition-colors hover:bg-app-status-error/10 hover:text-app-status-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <TwelveWeekRuler
          currentWeek={systemCurrentWeek}
          totalWeeks={totalWeeks}
          weekPercents={weekPercents}
          variant="lite"
        />

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-app-ink">
            {nextTask ? (
              <div className="flex items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleTask(goal.id, nextTask.id)}
                  aria-label={nextTask.completed ? "Hủy chốt việc" : "Chốt việc"}
                  className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-app-line text-app-ink-muted transition-colors hover:border-app-accent hover:text-app-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                >
                  {nextTask.completed ? (
                    <CheckCircle2 className="size-4 text-app-accent" aria-hidden="true" />
                  ) : (
                    <Circle className="size-3.5" aria-hidden="true" />
                  )}
                </button>
                <p className="min-w-0">
                  <strong className="font-semibold">Việc tiếp theo:</strong> <span>{nextTask.title}</span>.{" "}
                  {totalTasksCount > 0 ? (
                    <span className="text-app-ink-muted">
                      Hôm nay xong {completedTasksCount} trên {totalTasksCount}.
                    </span>
                  ) : null}
                </p>
              </div>
            ) : (
              <p className="text-app-ink-muted">
                {totalTasksCount > 0
                  ? `Hôm nay đã xong ${completedTasksCount} trên ${totalTasksCount} việc.`
                  : "Chưa có việc nào trong ngày hôm nay."}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
            <Button
              type="button"
              onClick={() => openTwelveWeekCenter(goal.id, isReviewDueToday ? "week" : "today")}
              className="min-h-10 bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
            >
              {isReviewDueToday ? "Đánh giá tuần" : "Mở kế hoạch"}
            </Button>
            <FutureSelfLetter goalId={goal.id} progress={progress} system={system} />
            {progress === 100 ? (
              <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={() => setIsAwardOpen(true)}>
                <Award className="size-4 text-app-accent" aria-hidden="true" />
                Vinh danh
              </Button>
            ) : null}
          </div>
        </div>
        {awardDialog}
      </article>
    );
  }

  // Standard goal row inside the flat "Mục tiêu khác" card matching mockup 32
  const isCompleted = progress === 100;
  return (
    <div id={`goal-card-${goal.id}`} className="px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <AreaIcon className="mt-0.5 size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-[15px] font-semibold leading-snug text-app-ink">{goal.title}</p>
            <p className="mt-0.5 text-[13px] text-app-ink-muted">
              {areaLabel}
              {isCompleted
                ? `, xong ${completedTasksCount} trên ${totalTasksCount} việc`
                : deadlineText
                  ? `, hạn ${deadlineText}`
                  : ""}
            </p>
            {/* Mobile progress bar below subtitle */}
            {!isCompleted ? (
              <div className="mt-2 h-[6px] w-full max-w-[220px] overflow-hidden rounded-full bg-app-accent-soft sm:hidden">
                <div className="h-full rounded-full bg-app-accent" style={{ width: `${progress}%` }} />
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 pl-8 sm:justify-end sm:pl-0">
          {isCompleted ? (
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-app-accent/20 bg-app-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-app-accent">
                Hoàn thành
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAwardOpen(true)}
                className="min-h-9 bg-app-surface text-[13px]"
              >
                <Award className="size-3.5 text-app-ink-muted" aria-hidden="true" />
                Vinh danh
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="hidden h-[6px] w-[140px] overflow-hidden rounded-full bg-app-accent-soft sm:block">
                <div className="h-full rounded-full bg-app-accent" style={{ width: `${progress}%` }} />
              </div>
              <span className="text-[14px] font-semibold text-app-ink-soft tabular-nums">{progress}%</span>
              {goal.tasks.length > 0 ? (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-label={`Xem danh sách việc của ${goal.title}`}
                  onClick={() => setIsExpanded((open) => !open)}
                  className="flex size-8 items-center justify-center rounded-full text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink"
                >
                  <ChevronRight
                    className={cn("size-4 transition-transform", isExpanded && "rotate-90")}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>
          )}

          <button
            type="button"
            onClick={() => setGoalToDelete(goal.id)}
            aria-label={`Xóa mục tiêu ${goal.title}`}
            className="flex size-8 items-center justify-center rounded-full text-app-ink-muted transition-colors hover:bg-app-status-error/10 hover:text-app-status-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Inline next open task (always reachable for quick check-off & multi-tab tests) */}
      {nextTask && !isExpanded ? (
        <div className="mt-2.5 flex items-center gap-2 pl-8 text-[13px] text-app-ink-soft">
          <button
            type="button"
            onClick={() => handleToggleTask(goal.id, nextTask.id)}
            aria-label={nextTask.completed ? "Hủy chốt việc" : "Chốt việc"}
            className="flex size-6 shrink-0 items-center justify-center rounded-full border border-app-line text-app-ink-muted transition-colors hover:border-app-accent hover:text-app-accent"
          >
            <Circle className="size-3.5" aria-hidden="true" />
          </button>
          <span className="truncate">{nextTask.title}</span>
        </div>
      ) : null}

      {/* Expanded full task checklist */}
      {isExpanded && goal.tasks.length > 0 ? (
        <div className="mt-3 space-y-2 border-t border-app-line/60 pt-3 pl-8">
          {goal.tasks.map((task) => (
            <div key={task.id} className="flex items-center gap-2.5 text-[14px]">
              <button
                type="button"
                onClick={() => handleToggleTask(goal.id, task.id)}
                aria-label={task.completed ? "Hủy chốt việc" : "Chốt việc"}
                className="flex size-7 shrink-0 items-center justify-center rounded-full border border-app-line text-app-ink-muted transition-colors hover:border-app-accent hover:text-app-accent"
              >
                {task.completed ? (
                  <CheckCircle2 className="size-4 text-app-accent" aria-hidden="true" />
                ) : (
                  <Circle className="size-3.5" aria-hidden="true" />
                )}
              </button>
              <span className={cn("min-w-0 break-words", task.completed ? "text-app-ink-muted line-through" : "text-app-ink")}>
                {task.title}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {awardDialog}
    </div>
  );
}
