import {
  ArrowRight,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Loader2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MamArtwork, MamSpeechBubble, OwlBadge } from "@/app/components/shared/MascotArtwork";
import { dispatchOpenAssistant } from "@/app/features/assistant/AIAssistant";
import { emitPetEvent } from "@/app/features/pet/petEvents";
import type { RescueModeStatus } from "@/features/plan12week/logic";
import { getUpcomingStrategicBlock } from "@/features/plan12week/logic/timeBlocks";
import { formatCalendarDate } from "../../utils/storage";
import type { TwelveWeekSystem, TwelveWeekTaskInstance, UniversalDailyCheckIn } from "../../utils/storage-types";
import {
  type DailyMood,
  getMoodLabel,
  MOOD_OPTIONS,
  type ReentryMode,
  type RescuePlanSummary,
} from "../../utils/twelve-week-system-ui";
import { EmptyTaskIllustration, ZenLeafIllustration } from "../illustrations";
import { EmptyState } from "../states";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Textarea } from "../ui/textarea";
import { useReducedMotion } from "../ui/use-reduced-motion";
import { TwelveWeekRescueNudge } from "./TwelveWeekRescueNudge";

interface WeekRange {
  start: string;
  end: string;
}
interface WeekCompletionSummary {
  completed: number;
  total: number;
  percent: number;
}

type TaskToggleResult = boolean | undefined;

interface TwelveWeekTodayTabProps {
  system: TwelveWeekSystem;
  currentWeek: number;
  currentWeekRange: WeekRange | null;
  currentPlanFocus: string;
  reviewDueToday: boolean;
  /** Suppress the inline yellow review-due strip when the top TwelveWeekSystemNotices banner is already shown. */
  suppressReviewDueBanner?: boolean;
  reviewStatusLabel: string;
  currentWeekScoreValue: number;
  weekCompletion: WeekCompletionSummary;
  coreTacticCount: number;
  optionalTacticCount: number;
  missedTasks: TwelveWeekTaskInstance[];
  todayQueue: TwelveWeekTaskInstance[];
  currentWeekTasksCount: number;
  todayDateKey: string;
  todayCompletedCount: number;
  todayRemainingCount: number;
  overdueOpenCount: number;
  optionalOpenThisWeekCount: number;
  hasPlanTasks?: boolean;
  hasLeadMetrics?: boolean;
  firstPriorityTask: TwelveWeekTaskInstance | null;
  secondaryTodayTasks: TwelveWeekTaskInstance[];
  hasSmartRescue: boolean;
  rescuePlanSummary: RescuePlanSummary | null;
  dailyMood: DailyMood;
  dailyNote: string;
  latestCheckIn: UniversalDailyCheckIn | null;
  onReentry: (mode: ReentryMode) => void;
  onApplyRecommendedReentry: () => void;
  onOpenSmartRescue: () => void;
  onToggleTask: (taskId: string, completed: boolean) => TaskToggleResult | Promise<TaskToggleResult>;
  onDailyMoodChange: (value: DailyMood) => void;
  onDailyNoteChange: (value: string) => void;
  onSaveCheckIn: () => void;
  onOpenWeekTab?: () => void;
  onNavigateToSetup?: () => void;
  rescueStatus?: RescueModeStatus | null;
  onPickTinyTask?: () => void;
  onReviewPlan?: () => void;
  onRescheduleTaskWithinWeek?: (taskId: string) => void;
  onRescheduleTaskToNextWeek?: (taskId: string) => void;
  onSkipNonCoreTask?: (taskId: string) => void;
}

interface TodayNextActionState {
  key: "setup-needed" | "review-due" | "primary-task" | "check-in" | "day-closed" | "clear-day";
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

function truncateCommitmentReminder(value: string, maxLength = 80): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

function getTaskCommitmentQuote(system: TwelveWeekSystem, task: TwelveWeekTaskInstance): string | null {
  const normalizedTaskName = task.leadIndicatorName.trim().toLocaleLowerCase("vi-VN");
  const indicator =
    system.leadIndicators.find((leadIndicator) => task.tacticId && leadIndicator.id === task.tacticId) ??
    system.leadIndicators.find(
      (leadIndicator) => leadIndicator.name.trim().toLocaleLowerCase("vi-VN") === normalizedTaskName,
    );
  const want = indicator?.commitment?.want?.trim();

  return want ? `“${truncateCommitmentReminder(want)}”` : null;
}

function getMoodBatteryIcon(value: DailyMood) {
  switch (value) {
    case "low":
      return BatteryLow;
    case "high":
      return BatteryFull;
    default:
      return BatteryMedium;
  }
}

export function TwelveWeekTodayTab({
  system,
  currentWeek,
  reviewDueToday,
  suppressReviewDueBanner = false,
  weekCompletion,
  coreTacticCount,
  optionalTacticCount,
  missedTasks,
  todayQueue,
  currentWeekTasksCount,
  todayDateKey,
  todayCompletedCount,
  todayRemainingCount,
  overdueOpenCount,
  optionalOpenThisWeekCount,
  hasPlanTasks = currentWeekTasksCount > 0 || todayQueue.length > 0,
  hasLeadMetrics = coreTacticCount + optionalTacticCount > 0,
  firstPriorityTask,
  secondaryTodayTasks = [],
  hasSmartRescue,
  rescuePlanSummary,
  dailyMood,
  dailyNote,
  latestCheckIn,
  onReentry,
  onApplyRecommendedReentry,
  onOpenSmartRescue,
  onToggleTask,
  onDailyMoodChange,
  onDailyNoteChange,
  onSaveCheckIn,
  onOpenWeekTab,
  onNavigateToSetup,
  rescueStatus,
  onPickTinyTask,
  onReviewPlan,
  onRescheduleTaskWithinWeek,
  onRescheduleTaskToNextWeek,
  onSkipNonCoreTask,
}: TwelveWeekTodayTabProps) {
  void overdueOpenCount;
  void optionalOpenThisWeekCount;
  void todayRemainingCount;
  const checkInTotal = todayQueue.length || currentWeekTasksCount || 1;
  const primaryTask = firstPriorityTask && !firstPriorityTask.completed ? firstPriorityTask : null;
  const hasPrimaryTask = Boolean(firstPriorityTask);
  const isPrimaryTaskCompleted = Boolean(firstPriorityTask?.completed);
  const primaryTaskCommitmentQuote = primaryTask ? getTaskCommitmentQuote(system, primaryTask) : null;
  const primaryTaskOverdue = Boolean(primaryTask && primaryTask.scheduledDate < todayDateKey);
  const primaryTaskCompletedToday = Boolean(
    firstPriorityTask?.completed && todayQueue.some((task) => task.id === firstPriorityTask.id),
  );
  const isFirstWeek = currentWeek === 1;
  const [isSavingCheckIn, setIsSavingCheckIn] = useState(false);
  const [optimisticTaskCompletionById, setOptimisticTaskCompletionById] = useState<Record<string, boolean>>({});
  const [isHeroDismissed, setIsHeroDismissed] = useState(false);
  const [showCheckInHistory, setShowCheckInHistory] = useState(false);
  const [isCheckInCardInView, setIsCheckInCardInView] = useState(true);
  const checkInCardRef = useRef<HTMLDivElement | null>(null);
  const upcomingStrategicBlock = getUpcomingStrategicBlock(system.weeklyTimeBlocks, new Date());
  const prefersReducedMotion = useReducedMotion();
  const loadingIconClassName = prefersReducedMotion ? "h-4 w-4" : "h-4 w-4 animate-spin";

  const canUseOverdueTaskActions = Boolean(
    onRescheduleTaskWithinWeek || onRescheduleTaskToNextWeek || onSkipNonCoreTask,
  );

  useEffect(() => {
    setOptimisticTaskCompletionById((current) => {
      let changed = false;
      const next = { ...current };

      Object.entries(current).forEach(([taskId, optimisticCompleted]) => {
        const task = todayQueue.find((item) => item.id === taskId);
        if (!task || task.completed === optimisticCompleted) {
          delete next[taskId];
          changed = true;
        }
      });

      return changed ? next : current;
    });
  }, [todayQueue]);

  const handleSaveCheckInClick = async () => {
    if (isSavingCheckIn) return;
    setIsSavingCheckIn(true);
    try {
      await Promise.resolve(onSaveCheckIn());
    } finally {
      setIsSavingCheckIn(false);
    }
  };

  const handleTaskCompletionChange = (taskId: string, completed: boolean) => {
    if (taskId in optimisticTaskCompletionById) return;

    const toggledTask = todayQueue.find((task) => task.id === taskId);
    const shouldEmitCompletion = Boolean(completed && toggledTask && !toggledTask.completed);
    const completesDailyFocus = shouldEmitCompletion && todayQueue.filter((task) => !task.completed).length <= 1;
    const emitCompletionEvent = () => {
      if (!shouldEmitCompletion) return;
      emitPetEvent({
        event: completesDailyFocus ? "dailyFocusCompleted" : "taskCompleted",
        source: "today",
      });
    };

    setOptimisticTaskCompletionById((current) => ({ ...current, [taskId]: completed }));

    const clearOptimisticTaskState = () => {
      setOptimisticTaskCompletionById((current) => {
        if (!(taskId in current)) return current;
        const next = { ...current };
        delete next[taskId];
        return next;
      });
    };

    Promise.resolve(onToggleTask(taskId, completed))
      .then((applied) => {
        if (applied === false) {
          clearOptimisticTaskState();
          return;
        }
        emitCompletionEvent();
      })
      .catch((error) => {
        clearOptimisticTaskState();
        console.error("Failed to toggle task:", error);
      });
  };

  const todayCheckIn = latestCheckIn?.date === todayDateKey ? latestCheckIn : null;
  const hasSavedTodayCheckIn = Boolean(todayCheckIn);
  const savedDailyMood = (todayCheckIn?.mood as DailyMood | undefined) ?? "steady";
  const savedDailyNote = todayCheckIn?.optionalNote?.trim() ?? "";
  const hasUnsavedDailyCheckInEdits = dailyMood !== savedDailyMood || dailyNote.trim() !== savedDailyNote;
  const showMobileStickyCheckIn = !hasSavedTodayCheckIn && hasUnsavedDailyCheckInEdits && !isCheckInCardInView;

  useEffect(() => {
    const updateCheckInCardVisibility = () => {
      if (window.innerWidth >= 640) {
        setIsCheckInCardInView(true);
        return;
      }

      const rect = checkInCardRef.current?.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        setIsCheckInCardInView(true);
        return;
      }

      setIsCheckInCardInView(rect.top < window.innerHeight - 132 && rect.bottom > 156);
    };

    updateCheckInCardVisibility();
    window.addEventListener("scroll", updateCheckInCardVisibility, { passive: true });
    window.addEventListener("resize", updateCheckInCardVisibility);
    return () => {
      window.removeEventListener("scroll", updateCheckInCardVisibility);
      window.removeEventListener("resize", updateCheckInCardVisibility);
    };
  }, []);

  const nextActionState: TodayNextActionState = (() => {
    if (!hasPlanTasks) {
      return {
        key: "setup-needed",
        title: "Chu kỳ chưa có việc",
        description: hasLeadMetrics
          ? "Kế hoạch có chỉ số lặp lại nhưng chưa có hàng việc. Mở Cài đặt kế hoạch để tạo lại hàng việc."
          : "Chu kỳ chưa có việc lặp lại. Mở Cài đặt kế hoạch để thêm 2–4 việc cốt lõi trước.",
        actionLabel: hasLeadMetrics ? "Mở Cài đặt kế hoạch" : "Cài đặt kế hoạch",
        onAction: onNavigateToSetup,
      };
    }

    if (primaryTask) {
      return {
        key: "primary-task",
        title: "Việc ưu tiên đang ở ngay bên dưới",
        description: "Bắt đầu từ thẻ việc quan trọng nhất rồi tick xong ở đó.",
      };
    }

    if (reviewDueToday && hasSavedTodayCheckIn) {
      return {
        key: "review-due",
        title: "Hôm nay nên chốt đánh giá tuần",
        description: "Check-in đã lưu. Dùng nút đánh giá tuần trong thẻ check-in để khóa lại bài học và ưu tiên tuần sau.",
      };
    }

    if (!hasSavedTodayCheckIn && (primaryTaskCompletedToday || todayCompletedCount > 0 || todayQueue.length === 0)) {
      return {
        key: "check-in",
        title: "Chốt ngày hôm nay bằng check-in ngắn",
        description: "Việc chính đã đi qua. Lưu năng lượng và một ghi chú ngắn để ngày mai tiếp tục nhanh hơn.",
        actionLabel: "Lưu check-in hôm nay",
        onAction: handleSaveCheckInClick,
      };
    }

    if (hasSavedTodayCheckIn) {
      return {
        key: "day-closed",
        title: "Hôm nay đã được chốt",
        description: reviewDueToday
          ? "Bước tiếp theo là mở tab Tuần để đánh giá tuần."
          : "Giữ nhịp như vậy. Lần tới quay lại tab Hôm nay để tiếp tục việc mới.",
        actionLabel: reviewDueToday ? "Mở tab Tuần" : "Xem tiến độ",
        onAction: reviewDueToday ? onOpenWeekTab : undefined,
      };
    }

    return {
      key: "clear-day",
      title: reviewDueToday ? "Hôm nay là ngày đánh giá tuần" : "Hôm nay đang gọn",
      description: reviewDueToday
        ? "Nếu không còn việc cần làm, mở tab Tuần để chốt đánh giá tuần."
        : "Không có việc nào đang chờ. Bạn có thể lưu check-in hoặc xem lại tuần.",
      actionLabel: reviewDueToday ? "Mở tab Tuần" : "Lưu check-in hôm nay",
      onAction: reviewDueToday ? onOpenWeekTab : handleSaveCheckInClick,
    };
  })();

  // Exclude active primary task from list when already shown in hero (if there are other tasks), matching mockup.
  // Keep incomplete tasks above completed tasks so checked items settle cleanly at the bottom.
  const rawListTasks =
    primaryTask && !isHeroDismissed && todayQueue.length > 1
      ? todayQueue.filter((t) => t.id !== primaryTask.id)
      : todayQueue;
  const listTasks = [...rawListTasks].sort((a, b) => {
    const aDone = optimisticTaskCompletionById[a.id] ?? a.completed;
    const bDone = optimisticTaskCompletionById[b.id] ?? b.completed;
    return Number(aDone) - Number(bDone);
  });
  const listTaskIds = new Set(listTasks.map((task) => task.id));
  const extraSecondaryTasks = secondaryTodayTasks.filter((task) => !listTaskIds.has(task.id));

  const mamBubbleMessage = primaryTaskOverdue
    ? "Không sao nếu lệch nhịp. Bắt đầu lại từ một việc nhỏ."
    : "Mừng bạn quay lại. Mình bắt đầu nhẹ thôi.";

  return (
    <div
      data-twelve-week-today-shell
      className={`flex min-w-0 flex-col gap-6 lg:gap-7 ${
        showMobileStickyCheckIn ? "pb-[calc(9rem+env(safe-area-inset-bottom))] sm:pb-0" : ""
      }`}
    >
      {reviewDueToday && !suppressReviewDueBanner ? (
        <div
          data-testid="today-review-due-prompt"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--app-radius-control)] bg-[var(--app-status-warning-soft)] px-4 py-3.5 text-[15px] text-app-ink"
        >
          <div className="flex min-w-[200px] flex-1 items-start gap-3">
            <CalendarClock className="mt-0.5 size-5 shrink-0 text-app-status-warning" aria-hidden="true" />
            <div>
              <strong className="font-semibold">Đánh giá tuần đang chờ.</strong> Chốt tuần trước khi mở thêm việc mới.
            </div>
          </div>
          {onOpenWeekTab ? (
            <Button variant="outline" size="sm" onClick={onOpenWeekTab}>
              Mở đánh giá tuần
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Main 2-column layout matching 28-hom-nay.png */}
      <div
        data-testid="today-main-work-grid"
        className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)] lg:gap-8"
      >
        {/* LEFT COLUMN: Primary hero card + Today list + Overdue recovery */}
        <div className="flex min-w-0 flex-col gap-6 lg:gap-7">
          {hasPrimaryTask && firstPriorityTask && !isHeroDismissed ? (
            <div
              data-testid="today-primary-hero"
              className="relative flex flex-col justify-between gap-4 rounded-card border-2 border-app-accent bg-app-surface p-[18px] lg:flex-row lg:items-end lg:gap-6 lg:p-6"
            >
              {isPrimaryTaskCompleted ? (
                <div className="flex-1">
                  <button
                    type="button"
                    className="absolute right-3 top-3 rounded-full p-1.5 text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                    onClick={() => setIsHeroDismissed(true)}
                    aria-label="Ẩn thông báo hoàn thành"
                  >
                    <X className="size-4" />
                  </button>
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-app-accent-soft text-app-accent">
                      <Check className="size-5" />
                    </span>
                    <h2 className="font-serif text-[20px] font-bold text-app-ink lg:text-[22px]">
                      Tuyệt vời! Bạn đã hoàn thành việc quan trọng nhất hôm nay
                    </h2>
                  </div>
                  <p className="mt-2 text-[15px] text-app-ink-muted">
                    Hãy ghi nhận nỗ lực của bản thân bằng một check-in ngắn bên cạnh để khép lại một ngày trọn vẹn.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                    <div>
                      <p className="text-[15px] text-app-ink-muted">
                        Việc quan trọng nhất hôm nay
                        <span className="sr-only">
                          {isFirstWeek ? " · Tuần 1 · Khởi đầu" : " · Ưu tiên duy nhất"}
                        </span>
                      </p>
                      <h2 className="mt-1 break-words font-serif text-[22px] font-bold leading-[1.25] tracking-[-0.01em] text-app-ink lg:text-[26px]">
                        {firstPriorityTask.title}
                      </h2>
                    </div>

                    <p className="text-[15px] leading-relaxed text-app-ink-muted">
                      {primaryTaskOverdue
                        ? "Việc này đang trễ – hôm nay hãy làm phiên bản gọn nhất. Duy trì nhịp quan trọng hơn làm hết."
                        : `Việc quan trọng hôm nay thuộc nhóm việc lặp lại “${firstPriorityTask.leadIndicatorName}”. Xong việc này là bạn đã giữ đúng tiến độ.`}
                    </p>

                    {isFirstWeek ? (
                      <p data-testid="today-first-week-encouragement" className="text-[14px] text-app-ink-muted">
                        Tuần đầu tiên: Bắt đầu nhỏ để tạo đà và giữ thói quen lâu dài.
                      </p>
                    ) : null}

                    {primaryTaskCommitmentQuote ? (
                      <p className="rounded-[var(--app-radius-control)] bg-app-bg-subtle px-3.5 py-2.5 text-[14px] italic text-app-ink-muted">
                        {primaryTaskCommitmentQuote}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        data-testid="today-primary-mark-done"
                        size="lg"
                        className="w-full sm:w-auto"
                        onClick={() => handleTaskCompletionChange(firstPriorityTask.id, true)}
                      >
                        <Check className="size-[18px]" aria-hidden="true" />
                        Đánh dấu xong
                      </Button>
                      {primaryTaskOverdue && onRescheduleTaskWithinWeek ? (
                        <Button
                          variant="outline"
                          size="lg"
                          className="w-full sm:w-auto"
                          onClick={() => onRescheduleTaskWithinWeek(firstPriorityTask.id)}
                        >
                          <CalendarClock className="size-[18px]" aria-hidden="true" />
                          Dời sang ngày khác
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* Mầm & bubble: horizontal on mobile, stacked on desktop */}
                  <div className="flex items-center gap-2.5 lg:w-[210px] lg:shrink-0 lg:flex-col lg:items-center">
                    <span className="lg:hidden">
                      <MamArtwork width={56} />
                    </span>
                    <MamSpeechBubble message={mamBubbleMessage} tone="tinted" />
                    <span className="hidden lg:block">
                      <MamArtwork width={84} />
                    </span>
                  </div>
                </>
              )}
            </div>
          ) : null}

          {!primaryTask ? (
            <div
              data-testid="today-next-action-panel"
              data-state={nextActionState.key}
              className="flex flex-col items-start gap-3 rounded-card border border-app-line bg-app-surface p-5 lg:p-6"
            >
              <h2 className="font-serif text-[20px] font-bold text-app-ink lg:text-[22px]">{nextActionState.title}</h2>
              <p className="max-w-[60ch] text-[15px] text-app-ink-muted">{nextActionState.description}</p>
              {nextActionState.onAction && nextActionState.actionLabel ? (
                <Button onClick={nextActionState.onAction}>
                  {nextActionState.actionLabel}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : null}

          {missedTasks.length > 0 ? (
            <div
              data-testid="today-overdue-recovery"
              className="flex flex-col gap-3 rounded-card border border-app-line bg-app-surface p-4 lg:p-5"
            >
              <div>
                <p className="text-[16px] font-semibold text-app-ink">{missedTasks.length} việc trễ cần điều chỉnh</p>
                <p className="mt-0.5 text-[14px] text-app-ink-muted">
                  Duy trì nhịp quan trọng hơn làm hết mọi việc.
                </p>
              </div>
              {hasSmartRescue && rescuePlanSummary ? (
                <div className="flex flex-wrap items-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft px-3.5 py-2.5 text-[14px]">
                  <Crown className="size-4 shrink-0 text-app-accent" aria-hidden="true" />
                  <span className="flex-1">
                    <strong className="font-semibold">Plus:</strong> {rescuePlanSummary.headline}
                  </span>
                  <Button variant="outline" size="sm" onClick={onApplyRecommendedReentry}>
                    Áp dụng
                  </Button>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => onReentry("push")}>
                  Dời sang tuần sau
                </Button>
                <Button size="sm" variant="outline" onClick={() => onReentry("lighten")}>
                  Giảm tải
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onReentry("restart")}>
                  Khởi động lại
                </Button>
                {!hasSmartRescue ? (
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={onOpenSmartRescue}>
                    <Crown className="size-4" aria-hidden="true" />
                    Plus
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Today queue list section */}
          <section data-tour-id="system-today-queue" className="flex flex-col gap-3.5">
            <div>
              <h2 className="font-serif text-[20px] font-bold leading-snug tracking-[-0.01em] text-app-ink lg:text-[22px]">
                Việc hôm nay
              </h2>
              <p className="mt-0.5 text-[15px] text-app-ink-muted">
                Xong {todayCompletedCount} trên {checkInTotal}, tuần này {weekCompletion.completed} trên{" "}
                {weekCompletion.total}
              </p>
            </div>

            {todayQueue.length === 0 ? (
              hasPlanTasks ? (
                <EmptyState
                  variant="dashed"
                  testId="today-empty-state"
                  illustration={<EmptyTaskIllustration className="w-full text-app-accent" />}
                  icon={<Check className="h-5 w-5" />}
                  title={reviewDueToday ? "Tuần đã sẵn sàng để chốt đánh giá tuần" : "Hết việc hôm nay"}
                  description={
                    reviewDueToday
                      ? "Mở tab Tuần để chốt đánh giá tuần và khóa ưu tiên cho tuần sau."
                      : "Lưu check-in ngắn ở bên cạnh, hoặc mở tab Tuần để chuẩn bị đánh giá tuần."
                  }
                  actions={
                    onOpenWeekTab && !reviewDueToday ? (
                      <Button variant="outline" onClick={onOpenWeekTab}>
                        Mở tab Tuần
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <EmptyState
                  variant="dashed"
                  testId="today-empty-state"
                  illustration={<ZenLeafIllustration className="w-full text-app-accent" />}
                  title="Chưa có việc nào trong chu kỳ này"
                  description={
                    hasLeadMetrics
                      ? "Chu kỳ đã có việc lặp lại, nhưng chưa có việc nào cho tuần này. Vào Cài đặt kế hoạch để tạo lại chu kỳ."
                      : "Chu kỳ chưa có việc lặp lại. Vào Cài đặt kế hoạch để thêm 2-4 việc lặp lại trước."
                  }
                  actions={
                    onNavigateToSetup ? (
                      <Button variant="secondary" onClick={onNavigateToSetup}>
                        {hasLeadMetrics ? "Mở Cài đặt kế hoạch" : "Cài đặt kế hoạch"}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Button>
                    ) : undefined
                  }
                />
              )
            ) : (
              <div className="overflow-hidden rounded-card border border-app-line bg-app-surface divide-y divide-app-line">
                {listTasks.map((task) => {
                  const taskCompleted = optimisticTaskCompletionById[task.id] ?? task.completed;
                  const isOverdue = !taskCompleted && task.scheduledDate < todayDateKey;
                  const taskCommitmentQuote = getTaskCommitmentQuote(system, task);

                  return (
                    <div
                      key={task.id}
                      className="flex min-h-[56px] items-start gap-3 px-4 py-3.5 lg:px-5 lg:py-[15px]"
                    >
                      <Checkbox
                        aria-label={`Hoàn thành việc: ${task.title}`}
                        checked={taskCompleted}
                        className="-ml-2 -mt-2"
                        onCheckedChange={(checked) => handleTaskCompletionChange(task.id, checked === true)}
                      />

                      <div className="min-w-0 flex-1">
                        <p
                          className={`break-words text-[16px] leading-normal ${
                            taskCompleted
                              ? "font-medium text-app-ink-muted line-through"
                              : "font-semibold text-app-ink"
                          }`}
                        >
                          {task.title}
                        </p>
                        {!taskCompleted ? (
                          <p className="mt-0.5 text-[14px] text-app-ink-muted">
                            {task.isCore ? "Việc cốt lõi" : "Việc tùy chọn"}
                            {isOverdue ? " · Đang trễ" : ""}
                          </p>
                        ) : null}
                        {taskCommitmentQuote ? (
                          <p className="mt-1 text-[13px] italic text-app-ink-muted">{taskCommitmentQuote}</p>
                        ) : null}

                        {isOverdue && canUseOverdueTaskActions ? (
                          <div data-testid={`overdue-actions-${task.id}`} className="mt-2.5 space-y-1.5">
                            <div className="flex flex-wrap gap-2">
                              {onRescheduleTaskWithinWeek ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="min-h-11"
                                  onClick={() => onRescheduleTaskWithinWeek(task.id)}
                                  data-action="reschedule-within-week"
                                  aria-label={`Đẩy ${task.title} sang ngày mai`}
                                >
                                  <CalendarClock className="size-4" aria-hidden="true" />
                                  Đẩy sang ngày mai
                                </Button>
                              ) : null}
                              {onRescheduleTaskToNextWeek || (onSkipNonCoreTask && !task.isCore) ? (
                                <details className="group rounded-[10px] border border-app-line bg-app-bg-subtle px-3">
                                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-[13px] font-medium text-app-ink-muted">
                                    Khác
                                    <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
                                  </summary>
                                  <div className="mt-1 flex flex-wrap gap-1.5 pb-2">
                                    {onRescheduleTaskToNextWeek ? (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="min-h-11"
                                        onClick={() => onRescheduleTaskToNextWeek(task.id)}
                                        data-action="reschedule-next-week"
                                        aria-label={`Dời ${task.title} sang tuần sau`}
                                      >
                                        <CalendarPlus className="size-3.5" aria-hidden="true" />
                                        Sang tuần sau
                                      </Button>
                                    ) : null}
                                    {onSkipNonCoreTask && !task.isCore ? (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="min-h-11"
                                        onClick={() => onSkipNonCoreTask(task.id)}
                                        data-action="skip-non-core"
                                        aria-label={`Bỏ qua việc tùy chọn ${task.title}`}
                                      >
                                        <X className="size-3.5" aria-hidden="true" />
                                        Bỏ qua
                                      </Button>
                                    ) : null}
                                  </div>
                                </details>
                              ) : null}
                            </div>
                            {task.isCore && (onRescheduleTaskWithinWeek || onRescheduleTaskToNextWeek) ? (
                              <span
                                data-testid={`overdue-core-note-${task.id}`}
                                className="block text-[13px] text-app-ink-muted"
                              >
                                Việc cốt lõi không thể bỏ — chỉ dời lịch.
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {extraSecondaryTasks.length > 0 ? (
              <div className="overflow-hidden rounded-card border border-app-line bg-app-surface divide-y divide-app-line">
                {extraSecondaryTasks.map((task) => {
                  const taskCompleted = optimisticTaskCompletionById[task.id] ?? task.completed;
                  return (
                    <div
                      key={task.id}
                      className="flex min-h-[52px] items-start gap-3 px-4 py-3 lg:px-5"
                    >
                      <Checkbox
                        aria-label={`Hoàn thành việc: ${task.title}`}
                        checked={taskCompleted}
                        className="-ml-2 -mt-2"
                        onCheckedChange={(checked) => handleTaskCompletionChange(task.id, checked === true)}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`break-words whitespace-normal text-[15px] leading-normal ${
                            taskCompleted
                              ? "font-medium text-app-ink-muted line-through"
                              : "font-medium text-app-ink"
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.leadIndicatorName ? (
                          <p className="mt-0.5 break-words text-[13px] text-app-ink-muted">
                            {task.leadIndicatorName}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {primaryTaskCompletedToday ? (
              <p
                data-testid="today-primary-done-nudge"
                className="rounded-[var(--app-radius-control)] bg-app-accent-soft px-4 py-3 text-[14px] font-medium text-app-accent"
              >
                Việc quan trọng nhất đã chốt xong – hãy lưu check-in ngắn để khép lại hôm nay.
              </p>
            ) : null}
          </section>
        </div>

        {/* RIGHT COLUMN: Daily Check-in + Cú quick help card */}
        <div
          ref={checkInCardRef}
          data-testid="today-check-in-column"
          data-twelve-week-checkin-card
          className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-6"
        >
          {/* Check-in panel */}
          <div className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6">
            <div>
              <h2 className="font-serif text-[20px] font-bold leading-snug tracking-[-0.01em] text-app-ink lg:text-[22px]">
                Hôm nay bạn thế nào?
              </h2>
              <p className="mt-0.5 text-[14px] text-app-ink-muted">Năng lượng của bạn lúc này</p>
            </div>

            {todayCheckIn ? (
              <div
                data-testid="today-check-in-saved"
                className="flex items-center gap-2 rounded-[10px] bg-app-accent-soft px-3 py-2 text-[13px] font-medium text-app-accent"
              >
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  Đã lưu: <strong>{getMoodLabel((todayCheckIn.mood as DailyMood | undefined) ?? "steady")}</strong>
                  <span className="sr-only"> {todayCheckIn.date}</span>
                </span>
              </div>
            ) : null}

            <fieldset className="m-0 flex gap-2.5 border-0 p-0">
              <legend className="sr-only">Năng lượng</legend>
              {MOOD_OPTIONS.map((option) => {
                const isActive = dailyMood === option.value;
                const Icon = getMoodBatteryIcon(option.value);

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`${option.label}: ${option.hint}`}
                    onClick={() => onDailyMoodChange(option.value)}
                    className={`flex flex-1 flex-col items-center justify-center gap-1.5 rounded-[14px] px-1 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 ${
                      isActive
                        ? "border-2 border-app-accent bg-app-surface text-app-ink"
                        : "border border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
                    }`}
                  >
                    <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
                    <span className="whitespace-nowrap text-[15px] font-semibold">{option.label}</span>
                  </button>
                );
              })}
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="daily-note" className="text-[15px] font-semibold text-app-ink">
                Ghi chú <span className="font-normal text-app-ink-muted">(không bắt buộc)</span>
              </label>
              <Textarea
                id="daily-note"
                rows={3}
                value={dailyNote}
                onChange={(event) => onDailyNoteChange(event.target.value)}
                placeholder="Bài học nhỏ hay cảm nhận hôm nay"
                className="min-h-[108px]"
              />
            </div>

            <Button
              size="lg"
              className="w-full"
              onClick={handleSaveCheckInClick}
              disabled={isSavingCheckIn}
              aria-busy={isSavingCheckIn}
              aria-label={hasSavedTodayCheckIn ? "Cập nhật check-in hôm nay" : "Lưu check-in hôm nay"}
            >
              {isSavingCheckIn ? (
                <>
                  <Loader2 className={loadingIconClassName} aria-hidden="true" />
                  Đang lưu...
                </>
              ) : hasSavedTodayCheckIn ? (
                "Cập nhật"
              ) : (
                "Lưu check-in"
              )}
            </Button>

            <div className="flex flex-col items-center gap-2 text-center">
              <button
                type="button"
                onClick={() => setShowCheckInHistory((open) => !open)}
                className="text-[15px] font-semibold text-app-accent hover:underline"
              >
                Lịch sử check-in
              </button>

              {showCheckInHistory ? (
                <div
                  aria-live="polite"
                  className="w-full rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle px-3.5 py-2.5 text-left text-[14px] text-app-ink-muted"
                >
                  {latestCheckIn ? (
                    <>
                      Gần nhất: {formatCalendarDate(latestCheckIn.date)} ·{" "}
                      <strong className="text-app-ink">
                        {getMoodLabel((latestCheckIn.mood as DailyMood | undefined) ?? "steady")}
                      </strong>
                    </>
                  ) : (
                    "Chưa có lịch sử check-in."
                  )}
                </div>
              ) : null}

              {onOpenWeekTab && reviewDueToday ? (
                <button
                  type="button"
                  data-testid="today-check-in-open-week"
                  onClick={onOpenWeekTab}
                  className="text-[14px] font-semibold text-app-accent hover:underline"
                >
                  Xem đánh giá tuần →
                </button>
              ) : null}
            </div>

            {upcomingStrategicBlock ? (
              <div className="border-t border-app-line pt-4">
                <p className="text-[13px] font-semibold text-app-accent">Khung giờ chiến lược</p>
                <p className="mt-0.5 text-[15px] font-semibold text-app-ink">
                  {upcomingStrategicBlock.startTime} · {upcomingStrategicBlock.durationMinutes} phút
                </p>
                <p className="mt-0.5 text-[14px] text-app-ink-muted">
                  Dành thời gian không xao nhãng cho việc quan trọng nhất.
                </p>
              </div>
            ) : null}
          </div>

          {/* Cú reschedule helper card */}
          <div className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6">
            <div className="flex items-start gap-3.5">
              <OwlBadge size={48} title="Cú" />
              <div className="min-w-0 flex-1">
                <h3 className="text-[16px] font-semibold text-app-ink">Cần đổi lịch?</h3>
                <p className="mt-0.5 text-[15px] leading-normal text-app-ink-muted">
                  Nhắn Cú, ví dụ “dời việc nộp đơn 2 sang ngày mai”. Cú luôn hỏi lại trước khi đổi.
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={dispatchOpenAssistant}>
              Nhắn Cú
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom full-width gentle rescue nudge */}
      {rescueStatus && rescueStatus.severity !== "none" ? (
        <TwelveWeekRescueNudge
          status={rescueStatus}
          variant="today"
          onPickTinyTask={onPickTinyTask}
          onQuickCheckIn={onSaveCheckIn}
          onOpenWeekTab={onOpenWeekTab}
          onReviewPlan={onReviewPlan ?? onNavigateToSetup}
        />
      ) : null}

      {/* Mobile sticky unsaved check-in bar */}
      {showMobileStickyCheckIn ? (
        <div
          data-twelve-week-today-mobile-checkin-bar
          className="fixed bottom-[calc(71px+env(safe-area-inset-bottom))] left-0 right-0 z-40 border-t border-app-line bg-app-surface px-5 py-3 sm:hidden"
        >
          <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-app-ink-muted">
            <span>Check-in hôm nay</span>
            <span>Chưa lưu</span>
          </div>
          <Button
            size="lg"
            className="w-full"
            onClick={handleSaveCheckInClick}
            disabled={isSavingCheckIn}
            aria-busy={isSavingCheckIn}
            aria-label="Lưu check-in hôm nay"
          >
            {isSavingCheckIn ? (
              <>
                <Loader2 className={loadingIconClassName} aria-hidden="true" />
                Đang lưu check-in...
              </>
            ) : (
              "Lưu check-in hôm nay"
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
