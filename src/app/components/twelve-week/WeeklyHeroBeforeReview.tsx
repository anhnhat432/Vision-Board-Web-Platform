import type { ExecutionInsight } from "@/features/plan12week/logic";
import { interpretWeeklyExecutionScore } from "@/features/plan12week/logic";
import { getTwelveWeekReviewDateInWeek, stripPerWeekUnitSuffix } from "../../utils/storage-twelve-week";
import type { LeadIndicator } from "../../utils/storage-types";
import { Button } from "../ui/button";
import { CountUp } from "../ui/count-up";

interface WeekCompletionSummary {
  completed: number;
  total: number;
  percent: number;
  isEmpty?: boolean;
}

interface WeeklyHeroBeforeReviewProps {
  currentWeekLimit: number;
  totalWeeks: number;
  currentWeekRange: { start: string; end: string } | null;
  currentPlanFocus: string;
  currentPlanMilestone: string;
  weekCompletion: WeekCompletionSummary;
  leadScoreValue: number;
  _lagScoreValue: number | null;
  _lagMetricName: string;
  _lagMetricValue: string;
  mergedIndicators: Array<LeadIndicator & { isCore: boolean }>;
  getTacticProgress: (indicator: LeadIndicator) => {
    total: number;
    completed: number;
    percent: number;
    status: "Not started" | "In Progress" | "Done" | "Behind";
  };
  formatCalendarDate: (date: string) => string;
  getReviewDayLabel: (day: string | number) => string;
  reviewDay: string | number;
  onStartEarlyReview: () => void;
  onReducePlan?: () => void;
  isCurrentWeek?: boolean;
  weeklyReflectionInsights?: ReadonlyArray<ExecutionInsight>;
}

function getDaysRemainingInWeek(endDateStr: string | undefined): number | null {
  if (!endDateStr) return null;
  const parsedEnd = new Date(`${endDateStr}T23:59:59`);
  if (Number.isNaN(parsedEnd.getTime())) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endStart = new Date(parsedEnd.getFullYear(), parsedEnd.getMonth(), parsedEnd.getDate());
  const diffDays = Math.round((endStart.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000));
  return diffDays >= 0 ? diffDays : null;
}

function formatDayMonth(dateStr: string | undefined): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getDate()}/${parsed.getMonth() + 1}`;
}

export function WeeklyHeroBeforeReview({
  currentWeekLimit,
  totalWeeks,
  currentWeekRange,
  currentPlanFocus,
  currentPlanMilestone,
  weekCompletion,
  leadScoreValue,
  mergedIndicators,
  getTacticProgress,
  formatCalendarDate,
  getReviewDayLabel,
  reviewDay,
  onStartEarlyReview,
  onReducePlan,
  isCurrentWeek = true,
}: WeeklyHeroBeforeReviewProps) {
  const scoreInterpretation = interpretWeeklyExecutionScore(leadScoreValue);
  const daysRemaining = isCurrentWeek ? getDaysRemainingInWeek(currentWeekRange?.end) : null;
  const reviewDateShort = formatDayMonth(
    getTwelveWeekReviewDateInWeek(currentWeekRange, reviewDay) ?? currentWeekRange?.end,
  );
  const isSlowPace = !weekCompletion.isEmpty && leadScoreValue < 50;

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      {/* Left column: Weekly tasks by lead indicator */}
      <section aria-labelledby="weekly-tactics-heading" className="min-w-0 space-y-3">
        <div className="space-y-1">
          <h2 id="weekly-tactics-heading" className="font-serif text-[20px] font-bold leading-snug text-app-ink">
            Việc của tuần
          </h2>
          {currentPlanFocus ? (
            <p className="text-[14px] leading-relaxed text-app-ink-muted">Trọng tâm: {currentPlanFocus}</p>
          ) : (
            <p className="text-[14px] leading-relaxed text-app-ink-muted">
              Tuần {currentWeekLimit} trên {totalWeeks}
              {currentWeekRange
                ? `, từ ${formatCalendarDate(currentWeekRange.start)} đến ${formatCalendarDate(currentWeekRange.end)}`
                : ""}
            </p>
          )}
          {currentPlanMilestone ? (
            <p className="text-[13px] text-app-ink-muted">Mốc tuần: {currentPlanMilestone}</p>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-card border border-app-line bg-app-surface">
          {mergedIndicators.length === 0 ? (
            <p className="px-5 py-8 text-center text-[15px] leading-relaxed text-app-ink-muted">
              Chưa có hành động lặp lại nào cho tuần này.
            </p>
          ) : (
            <div data-testid="weekly-tactics-list" className="divide-y divide-app-line">
              {mergedIndicators.map((indicator) => {
                const { total, completed, percent } = getTacticProgress(indicator);
                const targetCount = total || Number.parseInt(indicator.target, 10) || 1;
                const unitLabel = stripPerWeekUnitSuffix(indicator.unit, "lần");

                return (
                  <div
                    key={indicator.id || indicator.name}
                    className="flex min-w-0 items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="min-w-0">
                        <p className="break-words text-[15px] font-semibold leading-snug text-app-ink">
                          {indicator.name}
                        </p>
                        <p className="mt-0.5 text-[13px] text-app-ink-muted tabular-nums">
                          {completed} trên {targetCount} {unitLabel}
                        </p>
                      </div>
                      <div
                        className="h-[7px] w-full overflow-hidden rounded-full bg-app-accent-soft"
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${indicator.name}: ${percent}%`}
                      >
                        <div
                          className="h-full rounded-full bg-app-accent transition-[width] duration-300"
                          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                        />
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${
                        indicator.isCore
                          ? "border-app-accent/20 bg-app-accent-soft text-app-accent"
                          : "border-app-line bg-app-bg-subtle text-app-ink-muted"
                      }`}
                    >
                      {indicator.isCore ? "Cốt lõi" : "Tùy chọn"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right column: Weekly score card + Weekly review card */}
      <div className="min-w-0 space-y-5">
        <section
          aria-label="Điểm thực thi tuần này"
          className="space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6"
        >
          <div className="space-y-1">
            {weekCompletion.isEmpty ? (
              <p data-testid="weekly-lead-score" className="font-serif text-[26px] font-bold text-app-ink">
                Chưa có việc
              </p>
            ) : (
              <div className="font-serif text-[44px] font-bold leading-none tracking-[-0.03em] text-app-ink tabular-nums">
                <CountUp data-testid="weekly-lead-score" value={leadScoreValue} suffix="%" />
              </div>
            )}
            <p className="text-[14px] text-app-ink-muted tabular-nums">
              {weekCompletion.completed} trên {weekCompletion.total} việc
              {daysRemaining === 0
                ? ", hôm nay là ngày cuối"
                : daysRemaining !== null
                  ? `, còn ${daysRemaining} ngày`
                  : ""}
            </p>
          </div>

          {!weekCompletion.isEmpty ? (
            <div
              className="h-[7px] w-full overflow-hidden rounded-full bg-app-accent-soft"
              role="progressbar"
              aria-valuenow={leadScoreValue}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Điểm thực thi tuần ${currentWeekLimit}: ${leadScoreValue}%`}
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  isSlowPace ? "bg-app-status-warning" : "bg-app-accent"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, leadScoreValue))}%` }}
              />
            </div>
          ) : null}

          <p className="text-[14px] leading-relaxed text-app-ink-soft">{scoreInterpretation.advice}</p>

          {onReducePlan ? (
            <Button type="button" variant="outline" className="min-h-10 w-full bg-app-surface" onClick={onReducePlan}>
              Giảm tải tuần này
            </Button>
          ) : null}
        </section>

        <section
          aria-labelledby="weekly-review-card-heading"
          className="space-y-3 rounded-card border border-app-line bg-app-surface p-5 sm:p-6"
        >
          <h2 id="weekly-review-card-heading" className="font-serif text-[20px] font-bold text-app-ink">
            Đánh giá tuần
          </h2>
          <p className="text-[14px] leading-relaxed text-app-ink-muted">
            Mở vào {getReviewDayLabel(reviewDay)}
            {reviewDateShort ? ` ${reviewDateShort}` : ""}, mất khoảng 5 phút.
          </p>
          <Button type="button" className="min-h-11 w-full" onClick={onStartEarlyReview}>
            Đánh giá sớm
          </Button>
        </section>
      </div>
    </div>
  );
}
