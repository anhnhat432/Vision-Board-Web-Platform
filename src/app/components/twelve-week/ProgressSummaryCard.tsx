import { Lock } from "lucide-react";
import { interpretProgressTrend } from "@/features/plan12week/logic";
import { getTwelveWeekWeekRange } from "../../utils/storage-twelve-week";
import type { TwelveWeekSystem } from "../../utils/storage-types";
import type { HeatmapCell } from "../../utils/twelve-week-system-ui";
import { MamArtwork } from "../shared/MascotArtwork";
import { Button } from "../ui/button";
import { getProgressNextActionSuggestion, type ProgressNextActionSuggestion } from "./TwelveWeekProgressTab";

interface WeekRange {
  start: string;
  end: string;
}

interface WeekCompletionSummary {
  completed: number;
  total: number;
  percent: number;
}

interface ProgressSummaryCardProps {
  system: TwelveWeekSystem;
  currentWeek: number;
  currentWeekRange: WeekRange | null;
  currentWeekScoreValue: number;
  averageScore: number;
  reviewDoneCount: number;
  weekCompletion: WeekCompletionSummary;
  reviewDueToday?: boolean;
  hasAdvancedAnalytics?: boolean;
  executionHeatmap?: HeatmapCell[];
  onOpenTodayTab?: () => void;
  onOpenWeekTab?: () => void;
  onOpenSettingsTab?: () => void;
  onOpenCycleReview?: () => void;
  onOpenUpgradeAnalytics?: () => void;
  onNavigateToSetup?: () => void;
  onViewFull?: () => void;
}

function pickNextActionHandler(
  suggestion: ProgressNextActionSuggestion,
  callbacks: {
    onOpenTodayTab?: () => void;
    onOpenWeekTab?: () => void;
    onOpenSettingsTab?: () => void;
    onOpenCycleReview?: () => void;
    onNavigateToSetup?: () => void;
  },
): (() => void) | undefined {
  if (suggestion.target === "cycle_review") return callbacks.onOpenCycleReview ?? callbacks.onOpenWeekTab;
  if (suggestion.target === "week") return callbacks.onOpenWeekTab;
  if (suggestion.target === "settings") return callbacks.onOpenSettingsTab ?? callbacks.onNavigateToSetup;
  return callbacks.onOpenTodayTab;
}

function formatDayMonth(dateStr: string | undefined): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getDate()}/${parsed.getMonth() + 1}`;
}

function formatReviewedWeeksSummary(reviewedWeekNumbers: number[]): string {
  if (reviewedWeekNumbers.length === 0) return "Chưa có tuần nào";
  const sorted = [...reviewedWeekNumbers].sort((a, b) => a - b);
  if (sorted.length === 1) return `Tuần ${sorted[0]}`;
  if (sorted.length === 2) return `Tuần ${sorted[0]} và ${sorted[1]}`;
  return `Tuần ${sorted[0]} đến ${sorted[sorted.length - 1]}`;
}

function formatMilestoneList(milestones: number[]): string {
  if (milestones.length === 0) return "";
  if (milestones.length === 1) return `Tuần ${milestones[0]} là mốc kiểm tra`;
  const last = milestones[milestones.length - 1];
  const head = milestones.slice(0, -1).join(", ");
  return `Tuần ${head} và ${last} là mốc kiểm tra`;
}

export function ProgressSummaryCard({
  system,
  currentWeek,
  currentWeekRange,
  currentWeekScoreValue,
  averageScore,
  reviewDoneCount,
  weekCompletion,
  reviewDueToday = false,
  hasAdvancedAnalytics = false,
  executionHeatmap = [],
  onOpenTodayTab,
  onOpenWeekTab,
  onOpenSettingsTab,
  onOpenCycleReview,
  onOpenUpgradeAnalytics,
  onNavigateToSetup,
  onViewFull,
}: ProgressSummaryCardProps) {
  const boundedTotalWeeks = Math.max(system.totalWeeks, 1);
  const boundedCurrentWeek = Math.min(Math.max(currentWeek, 1), boundedTotalWeeks);
  const previousWeekEntry = system.scoreboard.find((entry) => entry.weekNumber === boundedCurrentWeek - 1);
  const previousWeekScore =
    previousWeekEntry && (previousWeekEntry.leadCompletionPercent > 0 || previousWeekEntry.weeklyScore > 0)
      ? previousWeekEntry.leadCompletionPercent || previousWeekEntry.weeklyScore
      : null;
  const hasAnyTasks = system.scoreboard.some((entry) => entry.weeklyScore > 0) || system.taskInstances.length > 0;

  const trend = interpretProgressTrend({
    currentWeek: boundedCurrentWeek,
    totalWeeks: boundedTotalWeeks,
    currentWeekScore: currentWeekScoreValue,
    previousWeekScore,
    averageScore,
    reviewDoneCount,
    reviewDueToday,
    hasAnyTasks,
  });

  const currentWeekScoreboardEntry = system.scoreboard.find((entry) => entry.weekNumber === currentWeek);
  const hasReviewedCurrentWeek =
    currentWeekScoreboardEntry?.reviewDone ||
    Boolean(system.weeklyReviews.find((review) => review.weekNumber === currentWeek)?.reviewCompleted);

  const nextActionSuggestion = getProgressNextActionSuggestion({
    currentWeek,
    totalWeeks: boundedTotalWeeks,
    hasOpenTasksThisWeek: weekCompletion.total > 0 && weekCompletion.completed < weekCompletion.total,
    reviewDueToday,
    hasReviewedCurrentWeek,
    hasAnyTasks,
  });

  const nextActionHandler = pickNextActionHandler(nextActionSuggestion, {
    onOpenTodayTab,
    onOpenWeekTab,
    onOpenSettingsTab,
    onOpenCycleReview,
    onNavigateToSetup,
  });

  const reviewedWeekNumbers = system.weeklyReviews
    .filter((review) => review.reviewCompleted)
    .map((review) => review.weekNumber);
  const reviewedWeeks = new Set(reviewedWeekNumbers);
  const reviewedWeeksCaption =
    reviewedWeekNumbers.length > 0
      ? formatReviewedWeeksSummary(reviewedWeekNumbers)
      : reviewDoneCount > 0
        ? formatReviewedWeeksSummary(system.scoreboard.filter((entry) => entry.reviewDone).map((entry) => entry.weekNumber))
        : "Chưa có tuần nào";
  const milestoneWeekList = [4, 8, 12].filter((weekNumber) => weekNumber <= boundedTotalWeeks);
  const milestoneWeeks = new Set(milestoneWeekList);
  const cycleWeeks = Array.from({ length: boundedTotalWeeks }, (_, index) => index + 1);
  const nextMilestoneWeek = milestoneWeekList.find((weekNumber) => weekNumber >= boundedCurrentWeek) ?? boundedTotalWeeks;
  const nextMilestoneLabel = `Tuần ${nextMilestoneWeek}`;
  const previousMilestoneWeek = [...milestoneWeekList].reverse().find((weekNumber) => weekNumber < boundedCurrentWeek);
  const currentPhaseStartWeek = previousMilestoneWeek ?? boundedCurrentWeek;
  const currentPhaseEndWeek = nextMilestoneWeek;
  const currentPhaseLabel =
    currentPhaseStartWeek === currentPhaseEndWeek
      ? `Tuần ${currentPhaseStartWeek}`
      : `Tuần ${currentPhaseStartWeek} đến Tuần ${currentPhaseEndWeek}`;

  const nextMilestoneRange = getTwelveWeekWeekRange(system, nextMilestoneWeek);
  const nextMilestoneDateText = nextMilestoneRange?.start
    ? `Bắt đầu ${formatDayMonth(nextMilestoneRange.start)}`
    : currentPhaseLabel;

  const getWeekCompletionPercent = (weekNumber: number): number => {
    const entry = system.scoreboard.find((item) => item.weekNumber === weekNumber);
    if (entry && entry.leadCompletionPercent > 0) return entry.leadCompletionPercent;
    const tasks = system.taskInstances.filter((task) => task.weekNumber === weekNumber && !task.skipped);
    if (tasks.length === 0) return entry?.weeklyScore ?? 0;
    const done = tasks.filter((task) => task.completed).length;
    return Math.round((done / tasks.length) * 100);
  };

  // Build 12x5 matrix strictly from real executionHeatmap (never invent fake cells for FREE users)
  const heatmapPreviewColumns = Array.from({ length: boundedTotalWeeks }, (_, weekIdx) => {
    const weekNumber = weekIdx + 1;
    const cellsForWeek = hasAdvancedAnalytics
      ? executionHeatmap.filter((cell) => cell.weekNumber === weekNumber)
      : [];
    return {
      weekNumber,
      cells: Array.from({ length: 5 }, (_, rowIdx) => {
        const cell = cellsForWeek[rowIdx];
        const percent = !hasAdvancedAnalytics || !cell || cell.total === 0 ? 0 : cell.percent;
        return { id: `hm-${weekNumber}-${rowIdx + 1}`, percent };
      }),
    };
  });

  const trendHeadline =
    previousWeekScore !== null && currentWeekScoreValue < previousWeekScore
      ? `Tuần ${boundedCurrentWeek} đang chậm hơn tuần ${boundedCurrentWeek - 1}`
      : trend.headline;

  const trendBody =
    previousWeekScore !== null && currentWeekScoreValue < previousWeekScore
      ? `Bạn hoàn thành ${previousWeekScore}% ở tuần ${boundedCurrentWeek - 1} và ${currentWeekScoreValue}% tới lúc này. ${trend.advice}`
      : trend.advice;

  return (
    <div className="min-w-0 space-y-6 pt-1">
      {/* 1. Unified 4-metric stat strip matching mockup 30 */}
      <section
        aria-label="Chỉ số tổng quan chu kỳ"
        className="grid grid-cols-2 overflow-hidden rounded-card border border-app-line bg-app-surface lg:grid-cols-4"
      >
        <div className="border-b border-r border-app-line p-4 sm:p-5 lg:border-b-0">
          <p className="font-serif text-[26px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]">
            {boundedCurrentWeek}/{boundedTotalWeeks}
          </p>
          <p className="mt-1 text-[14px] font-semibold text-app-ink">Tuần đang chạy</p>
          <p className="mt-0.5 text-[13px] text-app-ink-muted">
            {currentWeekRange
              ? `${formatDayMonth(currentWeekRange.start)} đến ${formatDayMonth(currentWeekRange.end)}`
              : `Chu kỳ ${boundedTotalWeeks} tuần`}
          </p>
        </div>

        <div className="border-b border-app-line p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <p className="font-serif text-[26px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]">
            {averageScore}%
          </p>
          <p className="mt-1 text-[14px] font-semibold text-app-ink">Hoàn thành trung bình</p>
          <p className="mt-0.5 text-[13px] text-app-ink-muted">
            {boundedCurrentWeek > 1 ? `Tuần 1 đến tuần ${boundedCurrentWeek}` : "Tuần đầu tiên"}
          </p>
        </div>

        <div className="border-r border-app-line p-4 sm:p-5">
          <p className="font-serif text-[26px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]">
            {reviewDoneCount}
          </p>
          <p className="mt-1 text-[14px] font-semibold text-app-ink">Tuần đã đánh giá</p>
          <p className="mt-0.5 text-[13px] text-app-ink-muted">{reviewedWeeksCaption}</p>
        </div>

        <div className="p-4 sm:p-5">
          <p
            data-testid="progress-next-milestone"
            className="font-serif text-[26px] font-bold leading-tight text-app-ink sm:text-[28px]"
          >
            {nextMilestoneLabel}
          </p>
          <p className="mt-1 text-[14px] font-semibold text-app-ink">Mốc tiếp theo</p>
          <p data-testid="progress-current-milestone" className="mt-0.5 text-[13px] text-app-ink-muted">
            {nextMilestoneDateText}
            <span className="sr-only"> ({currentPhaseLabel})</span>
          </p>
        </div>
      </section>

      {/* 2. Dark green band: weekly completion vertical ruler matching mockup 30 */}
      <section aria-labelledby="progress-weekly-band-heading" className="rounded-card bg-[var(--app-band)] p-5 sm:p-6">
        <div className="mb-5 space-y-1">
          <h2 id="progress-weekly-band-heading" className="font-serif text-[20px] font-bold text-white sm:text-[22px]">
            Mức hoàn thành từng tuần
          </h2>
          <p className="text-[14px] text-[#C4DACB]">
            {formatMilestoneList(milestoneWeekList) || `Chu kỳ ${boundedTotalWeeks} tuần`}
          </p>
        </div>

        <ol data-testid="progress-12-week-timeline" className="flex list-none gap-1 p-0 sm:gap-2">
          {cycleWeeks.map((weekNumber) => {
            const isCurrent = weekNumber === boundedCurrentWeek;
            const isReviewed = reviewedWeeks.has(weekNumber);
            const isMilestone = milestoneWeeks.has(weekNumber);
            const percent = getWeekCompletionPercent(weekNumber);
            const fillPercent =
              weekNumber > boundedCurrentWeek ? 0 : Math.min(100, Math.max(percent, isCurrent ? 8 : percent > 0 ? 10 : 0));

            const weekLabel = [
              `Tuần ${weekNumber}`,
              isCurrent ? "tuần hiện tại" : null,
              isReviewed ? "đã chốt đánh giá" : null,
              isMilestone ? "mốc kiểm tra" : null,
              weekNumber <= boundedCurrentWeek ? `${percent}%` : null,
            ]
              .filter(Boolean)
              .join(", ");

            return (
              <li
                key={weekNumber}
                data-testid={`progress-week-${weekNumber}`}
                data-reviewed={isReviewed ? "true" : "false"}
                data-milestone={isMilestone ? "true" : "false"}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={weekLabel}
                className="flex min-w-0 flex-1 flex-col items-stretch gap-1.5 text-center"
              >
                <div
                  className={`flex h-[52px] items-end overflow-hidden rounded-[6px] bg-white/10 sm:h-[72px] sm:rounded-[7px] ${
                    isCurrent ? "ring-2 ring-[var(--app-highlight)]" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`block w-full transition-[height] duration-300 ${
                      isCurrent ? "bg-[var(--app-highlight)]" : "bg-[#6FB48C]"
                    }`}
                    style={{ height: `${fillPercent}%` }}
                  />
                </div>
                <span
                  className={`text-[12px] font-semibold tabular-nums sm:text-[14px] ${
                    isMilestone ? "underline underline-offset-4" : ""
                  } ${isCurrent ? "text-[var(--app-highlight)]" : "text-[#A9C6B4]"}`}
                >
                  {weekNumber}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 3. Two-column bottom section: Plus advanced analytics preview + Mầm trend card */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section
          aria-labelledby="progress-advanced-analytics-heading"
          className="min-w-0 space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="progress-advanced-analytics-heading"
              className="font-serif text-[20px] font-bold text-app-ink"
            >
              Phân tích thực thi nâng cao
            </h2>
            <span className="rounded-full border border-app-accent/20 bg-app-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-app-accent">
              Plus
            </span>
          </div>

          <p className="text-[14px] leading-relaxed text-app-ink-muted">
            Mở bản đồ nhiệt, xu hướng theo tuần và hiệu quả từng việc lặp lại để biết nên chỉnh ở đâu.
          </p>

          <div className="relative">
            <div
              aria-hidden="true"
              className={`flex gap-1 sm:gap-1.5 ${hasAdvancedAnalytics ? "opacity-95" : "opacity-60"}`}
            >
              {heatmapPreviewColumns.map((col) => (
                <div key={`hm-w-${col.weekNumber}`} className="flex flex-1 flex-col gap-1 sm:gap-1.5">
                  {col.cells.map((cell) => (
                    <span
                      key={cell.id}
                      className={`block h-[14px] rounded-[4px] sm:h-[18px] ${
                        !hasAdvancedAnalytics
                          ? "bg-app-line/65"
                          : cell.percent >= 75
                            ? "bg-app-accent/85"
                            : cell.percent >= 40
                              ? "bg-app-accent/45"
                              : cell.percent > 0
                                ? "bg-app-accent/25"
                                : "bg-app-line/65"
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
            {!hasAdvancedAnalytics ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-app-line bg-app-surface/95 px-3 py-1 text-[12px] font-semibold text-app-ink shadow-xs">
                  <Lock className="size-3.5 text-app-ink-muted" aria-hidden="true" />
                  Xem trước
                </span>
              </div>
            ) : null}
          </div>

          {hasAdvancedAnalytics ? (
            onViewFull ? (
              <Button type="button" variant="outline" className="min-h-10 w-full bg-app-surface" onClick={onViewFull}>
                Xem phân tích chi tiết
              </Button>
            ) : null
          ) : (
            <Button
              type="button"
              variant="outline"
              className="min-h-10 w-full bg-app-surface"
              onClick={onOpenUpgradeAnalytics ?? onOpenSettingsTab}
            >
              Mở Plus
            </Button>
          )}
        </section>

        <section
          data-testid="progress-trend-hero"
          aria-labelledby="progress-trend-heading"
          className="min-w-0 space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6"
        >
          <div className="flex items-center gap-3.5">
            <span className="shrink-0">
              <MamArtwork width={60} title="Mầm" />
            </span>
            <h2 id="progress-trend-heading" className="font-serif text-[20px] font-bold leading-snug text-app-ink">
              {trendHeadline}
            </h2>
          </div>

          <p className="text-[14px] leading-relaxed text-app-ink-muted">{trendBody}</p>

          {nextActionHandler ? (
            <Button type="button" className="min-h-11 w-full" onClick={nextActionHandler}>
              {nextActionSuggestion.buttonLabel}
            </Button>
          ) : null}
        </section>
      </div>

      {onViewFull ? (
        <div className="flex justify-center">
          <Button type="button" variant="outline" size="sm" className="bg-app-surface" onClick={onViewFull}>
            Xem đầy đủ bảng điểm và cột mốc
          </Button>
        </div>
      ) : null}
    </div>
  );
}
