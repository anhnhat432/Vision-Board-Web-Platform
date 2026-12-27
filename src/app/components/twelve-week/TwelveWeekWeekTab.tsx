import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { NextWeekRecommendation, RescueModeStatus, WeeklyReviewViewModel } from "@/features/plan12week/logic";
import { calculateLagScore } from "@/features/plan12week/logic";
import { formatCalendarDate, getReviewDayLabel } from "../../utils/storage";
import { getTwelveWeekWeekRange } from "../../utils/storage-twelve-week";
import type {
  LeadIndicator,
  PricingPlanCode,
  TwelveWeekSystem,
  UniversalWeeklyReview,
} from "../../utils/storage-types";
import type { SuggestedNextWeekPlan, WeeklyReviewPremiumInsight } from "../../utils/twelve-week-premium";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { cn } from "../ui/utils";
import { TwelveWeekRescueNudge } from "./TwelveWeekRescueNudge";
import { WeeklyEmptyFuture } from "./WeeklyEmptyFuture";
import { WeeklyHeroBeforeReview } from "./WeeklyHeroBeforeReview";
import { WeeklyRail } from "./WeeklyRail";
import { WeeklyReviewForm } from "./WeeklyReviewForm";
import { WeeklyReviewSummary } from "./WeeklyReviewSummary";
import type { WeeklyReviewNextWeekHandoffResult } from "./WeeklyReviewNextWeekHandoff";

import "./TwelveWeekWeekTab.css";

interface WeekRange {
  start: string;
  end: string;
}

interface WeekCompletionSummary {
  completed: number;
  total: number;
  percent: number;
  isEmpty?: boolean;
}

export interface TwelveWeekWeeklyReviewForm {
  lagProgressValue: string;
  biggestOutputThisWeek: string;
  mainObstacle: string;
  keepTactic: string;
  reduceTactic: string;
  nextWeekPriority: string;
  commitmentStatuses: Record<string, WeeklyCommitmentStatus>;
  insights: string;
  nextWeekCommitments: string[];
  workloadDecision: "keep same" | "reduce slightly" | "increase slightly" | "";
}

type WeeklyCommitmentStatus = "kept" | "missed" | "not_set" | "unanswered";

interface TwelveWeekWeekTabProps {
  system: TwelveWeekSystem;
  currentWeekNumber?: number;
  currentWeekRange: WeekRange | null;
  currentPlanFocus: string;
  currentPlanMilestone: string;
  reviewDueToday: boolean;
  reviewStatusLabel: string;
  currentScoreValue: number;
  weekCompletion: WeekCompletionSummary;
  currentLagMetricValue: string;
  coreIndicators: LeadIndicator[];
  optionalIndicators: LeadIndicator[];
  currentPlanCode: PricingPlanCode;
  hasPremiumInsights: boolean;
  premiumInsight: WeeklyReviewPremiumInsight | null;
  suggestedNextWeekPlan: SuggestedNextWeekPlan | null;
  weeklyForm: TwelveWeekWeeklyReviewForm;
  currentReview?: UniversalWeeklyReview | null;
  onWeeklyFormChange: <K extends keyof TwelveWeekWeeklyReviewForm>(
    field: K,
    value: TwelveWeekWeeklyReviewForm[K],
  ) => void;
  onApplySuggestedPlan: () => void;
  onOpenPremiumInsights: () => void;
  onSaveWeeklyReview: (weekNumber: number) => Promise<{ status: "saved" | "failed" }>;
  onPrepareReviewEdit?: (weekNumber: number) => boolean;
  onResetReviewForm?: () => boolean;
  onApplyNextWeekHandoff?: (
    weekNumber: number,
    selection: { applyPriority: boolean; applyWorkload: boolean },
  ) => Promise<WeeklyReviewNextWeekHandoffResult>;
  onOpenTodayTab?: () => void;
  rescueStatus?: RescueModeStatus | null;
  onPickTinyTask?: () => void;
  onReducePlan?: () => void;
  nextWeekRecommendation?: NextWeekRecommendation | null;
  weeklyReviewViewModels: Readonly<Record<number, WeeklyReviewViewModel>>;
}

function normalizeCommitmentList(values: readonly string[] | undefined): string[] {
  if (!Array.isArray(values)) return [];
  return values.map((value) => value.trim()).filter(Boolean);
}

function getReviewNextWeekCommitments(review: UniversalWeeklyReview | null | undefined): string[] {
  const commitments = normalizeCommitmentList(review?.nextWeekCommitments);
  if (commitments.length > 0) return commitments;

  const legacyPriority = review?.nextWeekPriority?.trim();
  return legacyPriority ? [legacyPriority] : [];
}

export function TwelveWeekWeekTab({
  system,
  currentWeekNumber,
  currentWeekRange: propsWeekRange,
  currentPlanFocus: propsPlanFocus,
  currentPlanMilestone: propsPlanMilestone,
  reviewDueToday,
  weekCompletion: propsWeekCompletion,
  currentLagMetricValue,
  coreIndicators,
  optionalIndicators,
  currentPlanCode,
  hasPremiumInsights,
  premiumInsight,
  suggestedNextWeekPlan,
  weeklyForm,
  currentReview: propsReview,
  onWeeklyFormChange,
  onApplySuggestedPlan,
  onOpenPremiumInsights,
  onSaveWeeklyReview,
  onPrepareReviewEdit,
  onResetReviewForm,
  onApplyNextWeekHandoff,
  onOpenTodayTab,
  rescueStatus,
  onPickTinyTask,
  onReducePlan,
  nextWeekRecommendation,
  weeklyReviewViewModels,
}: TwelveWeekWeekTabProps) {
  const [selectedWeek, setSelectedWeek] = useState(system.currentWeek);

  useEffect(() => {
    setSelectedWeek(system.currentWeek);
  }, [system.currentWeek]);

  const isCurrentWeekSelected = selectedWeek === system.currentWeek;
  const currentWeekLimit = selectedWeek;

  function getTwelveWeekCompletion(weekNo: number) {
    const tasks = system.taskInstances.filter((t) => t.weekNumber === weekNo && !t.skipped);
    const completed = tasks.filter((t) => t.completed).length;
    const total = tasks.length;
    const isEmpty = total === 0;
    return {
      completed,
      total,
      percent: isEmpty ? 0 : Math.round((completed / total) * 100),
      isEmpty,
    };
  }

  const weekCompletion = isCurrentWeekSelected
    ? propsWeekCompletion
    : getTwelveWeekCompletion(selectedWeek);

  const currentReview = isCurrentWeekSelected
    ? (propsReview ?? null)
    : (system.weeklyReviews.find((review) => review.weekNumber === selectedWeek) ?? null);

  const currentWeekRange = isCurrentWeekSelected
    ? propsWeekRange
    : getTwelveWeekWeekRange(system, selectedWeek);

  const currentPlanFocus = isCurrentWeekSelected
    ? propsPlanFocus
    : (system.weeklyPlans.find((plan) => plan.weekNumber === selectedWeek)?.focus ?? "");

  const currentPlanMilestone = isCurrentWeekSelected
    ? propsPlanMilestone
    : (system.weeklyPlans.find((plan) => plan.weekNumber === selectedWeek)?.milestone ?? "");

  const reviewWeekNumber = selectedWeek;
  const testWeekLimit = Math.min(
    Math.max(currentWeekNumber ?? system.currentWeek, 1),
    Math.max(system.totalWeeks, 1),
  );
  const isFutureReviewWeek = reviewWeekNumber > testWeekLimit;
  const shouldConfirmEarlyReview = isCurrentWeekSelected && reviewWeekNumber === testWeekLimit && !reviewDueToday;

  const leadScoreValue = currentReview?.leadCompletionPercent ?? weekCompletion.percent;
  const lagMetricValue = isCurrentWeekSelected
    ? (currentLagMetricValue || system.lagMetric.currentValue)
    : (currentReview?.lagProgressValue || "");

  const lagScoreValue =
    system.lagMetric.target.trim().length > 0 && lagMetricValue
      ? calculateLagScore(
          {
            target: system.lagMetric.target,
            currentValue: lagMetricValue,
          },
          selectedWeek,
          system.totalWeeks,
        )
      : null;

  const previousReview = system.weeklyReviews.find((review) => review.weekNumber === selectedWeek - 1);
  const previousCommitments = getReviewNextWeekCommitments(previousReview);
  const nextWeekCommitments = normalizeCommitmentList(weeklyForm.nextWeekCommitments).slice(0, 3);
  const hasNextWeekCommitment = nextWeekCommitments.length > 0;
  const hasNextWeekAdjustment =
    hasNextWeekCommitment ||
    weeklyForm.reduceTactic.trim().length > 0 ||
    weeklyForm.workloadDecision === "reduce slightly" ||
    weeklyForm.workloadDecision === "increase slightly";
  const reviewIsCompleted = Boolean(currentReview?.reviewCompleted);
  const summaryReview = reviewIsCompleted ? (currentReview ?? null) : null;
  const summaryCommitmentsKept = normalizeCommitmentList(summaryReview?.commitmentsKept);
  const summaryCommitmentsMissed = normalizeCommitmentList(summaryReview?.commitmentsMissed);
  const summaryCommitmentTotal = summaryCommitmentsKept.length + summaryCommitmentsMissed.length;
  const summaryInsights =
    summaryReview?.insights?.trim() ||
    summaryReview?.reflection?.trim() ||
    summaryReview?.biggestOutputThisWeek?.trim();
  const summaryNextWeekCommitments = getReviewNextWeekCommitments(summaryReview);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [showEarlyReviewConfirm, setShowEarlyReviewConfirm] = useState(false);
  const [isEditingReview, setIsEditingReview] = useState(false);
  const [isStartingEarly, setIsStartingEarly] = useState(false);

  const canShowFormReview = isEditingReview || ((reviewDueToday || isStartingEarly) && isCurrentWeekSelected);
  const showForm = !reviewIsCompleted || isEditingReview;
  const reviewViewModel = weeklyReviewViewModels[selectedWeek];
  const isFinalWeek = selectedWeek === system.totalWeeks;
  const isHistoricalReviewWeek = selectedWeek < system.currentWeek;
  const isNoTaskWeek = Boolean(reviewViewModel?.evidence.completion.isEmpty);
  const isPerfectWeek = !isNoTaskWeek && reviewViewModel?.evidence.completion.percent === 100;
  const hasHumanReflection = Boolean(
    weeklyForm.keepTactic.trim() || weeklyForm.mainObstacle.trim() || weeklyForm.reduceTactic.trim(),
  );
  const canSubmitWeeklyReview =
    !isFutureReviewWeek &&
    (isFinalWeek || isHistoricalReviewWeek
      ? hasHumanReflection || hasNextWeekAdjustment
      : hasNextWeekAdjustment);
  const reviewStatusTitle = isFutureReviewWeek
    ? "Không thể chốt tuần tương lai."
    : isHistoricalReviewWeek
      ? canSubmitWeeklyReview
        ? "Đánh giá tuần trước đã đủ để lưu."
        : "Hãy ghi lại ít nhất một điều trước khi lưu."
    : shouldConfirmEarlyReview
      ? "Bạn đang chốt đánh giá tuần sớm."
      : canSubmitWeeklyReview
        ? "Đánh giá tuần đã đủ để lưu."
        : isFinalWeek
          ? "Hãy ghi lại ít nhất một điều trước khi lưu."
          : "Hãy chốt ít nhất một thay đổi cho tuần sau.";
  const reviewStatusHint = isFutureReviewWeek
    ? "Quay lại tuần hiện tại để chốt đánh giá tuần này."
    : isHistoricalReviewWeek
      ? canSubmitWeeklyReview
        ? "Chỉnh sửa này chỉ cập nhật đánh giá tuần trước; kế hoạch các tuần đã bắt đầu không thay đổi."
        : "Bạn có thể ghi điều nên giữ, nguyên nhân lệch nhịp hoặc bổ sung một thay đổi đã học được."
    : canSubmitWeeklyReview
      ? isFinalWeek
        ? "Đánh giá tuần cuối sẽ không tạo hoặc áp dụng kế hoạch Tuần 13."
        : "Đánh giá tuần sẽ lưu trước. Kế hoạch tuần sau chỉ đổi sau bước xem trước và xác nhận."
      : isFinalWeek
        ? "Bạn có thể ghi điều nên giữ, nguyên nhân lệch nhịp hoặc điều muốn mang sang chu kỳ mới."
        : "Thêm 1-3 thay đổi đủ cụ thể trong câu hỏi số 3.";
  const reviewStickyStatus = canSubmitWeeklyReview
    ? "Sẵn sàng lưu"
    : isFinalWeek || isHistoricalReviewWeek
      ? "Cần một ghi chú"
      : "Cần hướng tuần sau";

  const saveWeeklyReview = async () => {
    setIsSavingReview(true);
    try {
      const result = await onSaveWeeklyReview(selectedWeek);
      if (result?.status === "saved") {
        setIsStartingEarly(false);
        setIsEditingReview(false);
      }
    } finally {
      setIsSavingReview(false);
      setShowEarlyReviewConfirm(false);
    }
  };

  const handleSelectWeek = (weekNumber: number) => {
    if (weekNumber === selectedWeek) return;
    if (isEditingReview || isStartingEarly) onResetReviewForm?.();
    setIsEditingReview(false);
    setIsStartingEarly(false);
    setShowEarlyReviewConfirm(false);
    setSelectedWeek(weekNumber);
  };

  const handleSaveReviewClick = async () => {
    if (isSavingReview || !canSubmitWeeklyReview) return;
    if (isFutureReviewWeek) return;
    if (shouldConfirmEarlyReview) {
      setShowEarlyReviewConfirm(true);
      return;
    }
    await saveWeeklyReview();
  };

  const getTacticProgress = (indicator: LeadIndicator) => {
    const tasks = system.taskInstances.filter(
      (t) =>
        t.weekNumber === currentWeekLimit && (t.tacticId === indicator.id || t.leadIndicatorName === indicator.name),
    );
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    let status: "Not started" | "In Progress" | "Done" | "Behind" = "Not started";
    const todayStr = new Date().toISOString().split("T")[0];
    const hasBehindTask = tasks.some((t) => !t.completed && t.scheduledDate && t.scheduledDate < todayStr);

    if (total === 0) {
      status = "Not started";
    } else if (completed === total) {
      status = "Done";
    } else if (hasBehindTask) {
      status = "Behind";
    } else if (completed > 0) {
      status = "In Progress";
    } else {
      status = "Not started";
    }

    return { total, completed, percent, status };
  };

  const mergedIndicators = [
    ...coreIndicators.map((ind) => ({ ...ind, isCore: true })),
    ...optionalIndicators.map((ind) => ({ ...ind, isCore: false })),
  ];

  // Staggered animation index tracker
  const staggerRef = useRef(0);
  const nextStaggerIndex = () => {
    staggerRef.current += 1;
    return staggerRef.current - 1;
  };
  useEffect(() => {
    staggerRef.current = 0;
  }, []);

  const StaggerSection = ({
    children,
    className,
    style,
  }: {
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
  }) => (
    <div
      className={cn("weekly-stagger-item", className)}
      style={{ "--stagger-index": nextStaggerIndex(), ...style } as React.CSSProperties}
    >
      {children}
    </div>
  );

  return (
    <div
      data-testid="weekly-review-shell"
      className={`flex flex-col gap-4 pt-1 sm:gap-5 sm:pt-2 ${showForm && canShowFormReview ? "pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-0" : "pb-24 md:pb-0"}`}
    >
      <AlertDialog open={showEarlyReviewConfirm} onOpenChange={setShowEarlyReviewConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Lưu đánh giá tuần trước khi tuần kết thúc?</AlertDialogTitle>
            <AlertDialogDescription>
              Tuần hiện tại chưa tới ngày đánh giá tuần. Nếu lưu sớm, hệ thống sẽ ghi nhận kết quả tuần này ngay bây giờ
              và dùng dữ liệu đó để gợi ý bước tiếp theo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSavingReview}>Quay lại chỉnh sửa</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSavingReview}
              onClick={(event) => {
                event.preventDefault();
                void saveWeeklyReview();
              }}
            >
              {isSavingReview ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 motion-safe:animate-spin" />
                  Đang lưu…
                </>
              ) : (
                "Vẫn lưu sớm"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {rescueStatus &&
        rescueStatus.severity !== "none" &&
        !(isCurrentWeekSelected && !reviewIsCompleted && !canShowFormReview) && (
          <TwelveWeekRescueNudge
            status={rescueStatus}
            variant="week"
            onPickTinyTask={onPickTinyTask ?? onOpenTodayTab}
            onOpenWeekTab={onOpenTodayTab}
            onReducePlan={onReducePlan}
            onReviewPlan={onApplySuggestedPlan}
          />
        )}

      <WeeklyRail
        totalWeeks={system.totalWeeks}
        currentWeek={system.currentWeek}
        selectedWeek={selectedWeek}
        reviews={system.weeklyReviews}
        getCompletion={getTwelveWeekCompletion}
        onSelectWeek={handleSelectWeek}
      />

      {selectedWeek > system.currentWeek ? (
        <StaggerSection>
          <WeeklyEmptyFuture
            weekNo={selectedWeek}
            currentWeek={system.currentWeek}
            system={system}
            onSelectWeek={setSelectedWeek}
          />
        </StaggerSection>
      ) : (
        <>
          {selectedWeek < system.currentWeek && !reviewIsCompleted && (
            <StaggerSection>
              <div className="relative flex items-center gap-3 overflow-hidden rounded-xl border border-app-status-error/20 bg-app-status-error/5 p-4 text-[15px] text-app-status-error">
                <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                <span className="leading-relaxed font-serif font-medium">
                  Tuần {selectedWeek} đã kết thúc mà không được chốt đánh giá tuần. Bạn vẫn có thể xem lại điểm thực thi và chi tiết hành động bên dưới.
                </span>
              </div>
            </StaggerSection>
          )}

          {!reviewIsCompleted && !canShowFormReview && (
            <StaggerSection>
              <WeeklyHeroBeforeReview
                currentWeekLimit={currentWeekLimit}
                totalWeeks={system.totalWeeks}
                currentWeekRange={currentWeekRange}
                currentPlanFocus={currentPlanFocus}
                currentPlanMilestone={currentPlanMilestone ?? ""}
                weekCompletion={weekCompletion}
                leadScoreValue={leadScoreValue}
                _lagScoreValue={lagScoreValue}
                _lagMetricName={system.lagMetric.name}
                _lagMetricValue={lagMetricValue}
                mergedIndicators={mergedIndicators}
                getTacticProgress={getTacticProgress}
                formatCalendarDate={formatCalendarDate}
                getReviewDayLabel={(day) => getReviewDayLabel(String(day))}
                reviewDay={system.reviewDay}
                isCurrentWeek={isCurrentWeekSelected}
                onReducePlan={onReducePlan}
                onStartEarlyReview={() => {
                  if (onPrepareReviewEdit && !onPrepareReviewEdit(selectedWeek)) return;
                  setIsStartingEarly(true);
                }}
              />
            </StaggerSection>
          )}

          {showForm && canShowFormReview && reviewViewModel && (
            <WeeklyReviewForm
              system={system}
              currentWeekLimit={currentWeekLimit}
              totalWeeks={system.totalWeeks}
              currentWeekRange={currentWeekRange}
              currentPlanFocus={currentPlanFocus}
              lagScoreValue={lagScoreValue}
              lagMetricValue={lagMetricValue}
              reviewViewModel={reviewViewModel}
              currentPlanCode={currentPlanCode}
              hasPremiumInsights={hasPremiumInsights}
              premiumInsight={premiumInsight}
              suggestedNextWeekPlan={suggestedNextWeekPlan}
              weeklyForm={weeklyForm}
              previousCommitments={previousCommitments}
              nextWeekCommitments={nextWeekCommitments}
              canSubmitWeeklyReview={canSubmitWeeklyReview}
              reviewStatusTitle={reviewStatusTitle}
              reviewStatusHint={reviewStatusHint}
              reviewStickyStatus={reviewStickyStatus}
              isSavingReview={isSavingReview}
              isEditingReview={isEditingReview}
              isStartingEarly={isStartingEarly}
              isFinalWeek={isFinalWeek}
              isNoTaskWeek={isNoTaskWeek}
              isPerfectWeek={isPerfectWeek}
              formatCalendarDate={formatCalendarDate}
              onWeeklyFormChange={onWeeklyFormChange}
              onApplySuggestedPlan={onApplySuggestedPlan}
              onOpenPremiumInsights={onOpenPremiumInsights}
              onSaveWeeklyReview={handleSaveReviewClick}
              onCancelReview={() => {
                setIsEditingReview(false);
                setIsStartingEarly(false);
                onResetReviewForm?.();
              }}
            />
          )}

          {summaryReview && !isEditingReview && reviewViewModel && (
            <StaggerSection>
              <WeeklyReviewSummary
                system={system}
                currentWeekLimit={currentWeekLimit}
                lagScoreValue={lagScoreValue}
                lagMetricValue={lagMetricValue}
                reviewViewModel={reviewViewModel}
                mergedIndicators={mergedIndicators}
                getTacticProgress={getTacticProgress}
                summaryReview={summaryReview}
                summaryCommitmentsKept={summaryCommitmentsKept}
                summaryCommitmentsMissed={summaryCommitmentsMissed}
                summaryCommitmentTotal={summaryCommitmentTotal}
                summaryInsights={summaryInsights ?? ""}
                summaryNextWeekCommitments={summaryNextWeekCommitments}
                formatCalendarDate={formatCalendarDate}
                onEditReview={() => {
                  if (onPrepareReviewEdit && !onPrepareReviewEdit(selectedWeek)) return;
                  setIsEditingReview(true);
                }}
                nextWeekRecommendation={nextWeekRecommendation ?? null}
                onOpenTodayTab={onOpenTodayTab}
                onApplyNextWeekHandoff={onApplyNextWeekHandoff}
              />
            </StaggerSection>
          )}
        </>
      )}
    </div>
  );
}
