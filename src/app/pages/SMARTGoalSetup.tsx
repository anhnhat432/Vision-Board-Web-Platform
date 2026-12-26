import { ArrowLeft, Telescope } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  buildSmartGoal,
  evaluateSmartGoalQuality,
  inferGoalArchetype,
  isPendingSMARTGoal,
  mapFocusAreaToDomain,
  normalizeListInput,
  parseNumberInput,
  type SmartGoal,
} from "@/lib/smart-goal";
import { type GoalArchetype, getArchetypeQualityHints } from "@/lib/smart-goal/goalArchetypes";
import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { GuidedFlowLockedGate, GuidedFlowShell } from "../components/shared/GuidedFlowShell";
import { UpgradePaywallDialog } from "../components/UpgradePaywallDialog";
import { Button } from "../components/ui/button";
import { FormSkeleton } from "../components/ui/skeleton";
import { useSetAssistantPageContext } from "../features/assistant/AssistantPageContextProvider";
import { useDirtyFormGuard } from "../hooks/useDirtyFormGuard";
import { useSaveStatus } from "../hooks/useSaveStatus";
import { useScrollToTopOnChange } from "../hooks/useScrollToTopOnChange";
import { trackAnalyticsEvent } from "../utils/analytics";
import { getScoredLifeArea, hasRealLifeBalance } from "../utils/core-flow-guard";
import { hasReachedLimit } from "../utils/feature-entitlements";
import { getSmartGoalStarter, getSmartGoalStarterPreview } from "../utils/smart-goal-starters";
import { APP_STORAGE_KEYS, getCurrentPlan, getLifeAreaLabel, getUserData } from "../utils/storage";
import type { AspirationalVision as AspirationalVisionModel } from "../utils/storage-types";
import {
  getArchetypeForIntent,
  getUserIntentId,
  hasActionableArchetypeHint,
  type UserIntentId,
} from "../utils/user-intent";
import { buildDefaultFeasibilityAnswers, buildQuickPlanFeasibilityResult } from "./FeasibilityCheck/helpers";
import { AchievableStep } from "./SMARTGoalSetup/components/AchievableStep";
import { CompletionBridge } from "./SMARTGoalSetup/components/CompletionBridge";
import { MeasurableStep } from "./SMARTGoalSetup/components/MeasurableStep";
import { RelevantStep } from "./SMARTGoalSetup/components/RelevantStep";
import { SmartGoalStepShell } from "./SMARTGoalSetup/components/SmartGoalStepShell";
import { SpecificStep } from "./SMARTGoalSetup/components/SpecificStep";
import { TimeBoundStep } from "./SMARTGoalSetup/components/TimeBoundStep";
import { SMART_STEPS } from "./SMARTGoalSetup/constants";
import {
  buildSMARTDataFromDraft,
  buildSmartGoalFromFormData,
  createInitialSMARTData,
  getQualityScoreBucket,
  getStepQualityHint,
  getStepValidationError,
  hasStepDraftContent,
} from "./SMARTGoalSetup/helpers";
import type { SMARTData, SmartStepKey } from "./SMARTGoalSetup/types";

type FlushableDebouncedSave<T> = {
  schedule: (value: T) => void;
  flush: () => void;
  cancel: () => void;
};

function createFlushableDebouncedSave<T>(callback: (value: T) => void, delayMs: number): FlushableDebouncedSave<T> {
  let timer: number | null = null;
  let pendingValue: T | null = null;

  const flush = () => {
    if (pendingValue === null) return;

    if (timer) {
      window.clearTimeout(timer);
      timer = null;
    }

    const value = pendingValue;
    pendingValue = null;
    callback(value);
  };

  return {
    schedule: (value) => {
      pendingValue = value;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(flush, delayMs);
    },
    flush,
    cancel: () => {
      if (timer) window.clearTimeout(timer);
      timer = null;
      pendingValue = null;
    },
  };
}

export function SMARTGoalSetup() {
  const navigate = useNavigate();
  const [setupState, setSetupState] = useState<"checking" | "needs_life_balance" | "needs_life_insight" | "ready">(
    "checking",
  );
  const [currentStep, setCurrentStep] = useState(0);
  const [showCompletionBridge, setShowCompletionBridge] = useState(false);
  const [postSmartGoalDestination, setPostSmartGoalDestination] = useState<"/feasibility" | "/12-week-setup">(
    "/feasibility",
  );
  const [focusArea, setFocusArea] = useState<string>("");
  const [smartData, setSmartData] = useState<SMARTData>(createInitialSMARTData());
  const [userIntent, setUserIntentState] = useState<UserIntentId | null>(null);
  const [archetypeOverride, setArchetypeOverride] = useState<GoalArchetype | null>(null);
  const [aspirationalVision, setAspirationalVision] = useState<AspirationalVisionModel | null>(null);
  const [isVisionPromptDismissed, setIsVisionPromptDismissed] = useState(false);
  const [isGoalLimitPaywallOpen, setIsGoalLimitPaywallOpen] = useState(false);
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("saved");
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const stepTopRef = useRef<HTMLDivElement | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const data = getUserData();
    setAspirationalVision(data.aspirationalVision ?? null);
    if (!hasRealLifeBalance(data)) {
      setSetupState("needs_life_balance");
      return;
    }

    const area = localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea);
    if (!area || !getScoredLifeArea(data, area)) {
      setSetupState("needs_life_insight");
      return;
    }

    setFocusArea(area);

    const draft = localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal);
    if (!draft) {
      setSetupState("ready");
      return;
    }

    try {
      const parsed = JSON.parse(draft);
      const parsedFocusArea = isPendingSMARTGoal(parsed) && parsed.focusArea.trim().length > 0 ? parsed.focusArea : "";

      if (area && parsedFocusArea && parsedFocusArea !== area) {
        setSetupState("ready");
        return;
      }

      if (!area && parsedFocusArea) {
        setFocusArea(parsedFocusArea);
      }

      const initialSmartData = buildSMARTDataFromDraft(parsed);
      setSmartData(initialSmartData);
      setLastSavedSnapshot(JSON.stringify(buildSmartGoalFromFormData(initialSmartData, parsedFocusArea || area)));
      setLastSavedAt(new Date());
    } catch {
      // Ignore malformed drafts.
    }

    setUserIntentState(getUserIntentId());
    setSetupState("ready");
  }, []);

  const firstStepData = SMART_STEPS[0];
  if (!firstStepData) {
    throw new Error("Các bước mục tiêu SMART chưa được cấu hình.");
  }

  const currentStepData = SMART_STEPS[currentStep] ?? firstStepData;
  const currentStepKey = currentStepData.key;

  useSetAssistantPageContext({
    pageType: "smart-wizard",
    currentStep: currentStepKey,
    hint:
      currentStepKey === "specific"
        ? "Đang viết mục tiêu cụ thể, có thể hình dung được"
        : currentStepKey === "measurable"
          ? "Đang đặt thước đo định lượng cho mục tiêu"
          : currentStepKey === "achievable"
            ? "Đang kiểm tra mục tiêu có làm được trong điều kiện hiện tại"
            : currentStepKey === "relevant"
              ? "Đang xác định lý do mục tiêu này quan trọng"
              : currentStepKey === "timeBound"
                ? "Đang chốt deadline và timeline"
                : undefined,
  });

  const intentArchetype: GoalArchetype | null = useMemo(() => {
    if (!userIntent || !hasActionableArchetypeHint(userIntent)) return null;
    return getArchetypeForIntent(userIntent);
  }, [userIntent]);

  const inferredArchetype: GoalArchetype = useMemo(() => {
    if (intentArchetype) return intentArchetype;
    return inferGoalArchetype({
      domain: focusArea ? mapFocusAreaToDomain(focusArea) : undefined,
      focusArea,
      goalStatement: smartData.specific.goal_statement,
      metricName: smartData.measurable.metric_name,
    });
  }, [focusArea, intentArchetype, smartData.measurable.metric_name, smartData.specific.goal_statement]);
  const archetype: GoalArchetype = archetypeOverride ?? inferredArchetype;
  const isArchetypeOverridden = archetypeOverride !== null;

  const intentMetricHint = useMemo(() => {
    if (!intentArchetype) return undefined;
    return getArchetypeQualityHints(intentArchetype).recommendedMetric;
  }, [intentArchetype]);

  const totalSteps = SMART_STEPS.length;
  const smartGoalStarter = useMemo(() => getSmartGoalStarter(focusArea), [focusArea]);
  const currentStepError = getStepValidationError(currentStepKey, smartData);
  const hasMinimumGoalStatement = smartData.specific.goal_statement.trim().length >= 10;
  const isCurrentStepValid = currentStepError === null && (currentStepKey !== "timeBound" || hasMinimumGoalStatement);
  const currentStepHasDraftContent = hasStepDraftContent(currentStepKey, smartData);
  const currentStarterPreview = getSmartGoalStarterPreview(currentStepKey, smartGoalStarter);
  const shouldShowCurrentStepError =
    currentStepError !== null &&
    (attemptedSubmit ||
      (currentStepKey === "specific"
        ? smartData.specific.goal_statement.trim().length > 0
        : currentStepHasDraftContent));
  const liveSmartGoal = useMemo(() => buildSmartGoalFromFormData(smartData, focusArea), [smartData, focusArea]);
  const qualityResult = useMemo(() => evaluateSmartGoalQuality(liveSmartGoal), [liveSmartGoal]);
  const currentStepSoftWarning =
    currentStepError === null ? getStepQualityHint(currentStepKey, qualityResult, currentStepHasDraftContent) : null;
  const qualityFeedback =
    currentStepKey === "timeBound"
      ? {
          level: qualityResult.level,
          overallScore: qualityResult.overallScore,
          warnings: qualityResult.warnings,
          suggestions: qualityResult.suggestions,
          canProceedToFeasibility: qualityResult.canProceedToFeasibility,
        }
      : null;

  const hasAnyDraftContent = useMemo(
    () => SMART_STEPS.some((step) => hasStepDraftContent(step.key, smartData)),
    [smartData],
  );
  const currentSnapshot = useMemo(() => JSON.stringify(liveSmartGoal), [liveSmartGoal]);
  const isDirty = setupState === "ready" && hasAnyDraftContent && currentSnapshot !== lastSavedSnapshot;
  const debouncedSaveRef = useRef<FlushableDebouncedSave<string> | null>(null);

  const saveSmartGoalSnapshot = useCallback((snapshot: string) => {
    setAutoSaveStatus("saving");
    localStorage.setItem(APP_STORAGE_KEYS.pendingSmartGoal, snapshot);
    setLastSavedSnapshot(snapshot);
    setLastSavedAt(new Date());
    setAutoSaveStatus("saved");
  }, []);

  if (!debouncedSaveRef.current) {
    debouncedSaveRef.current = createFlushableDebouncedSave(saveSmartGoalSnapshot, 600);
  }

  useEffect(() => {
    if (setupState !== "ready") return;
    if (!hasAnyDraftContent) return;
    if (!isDirty) {
      setAutoSaveStatus("saved");
      return;
    }

    setAutoSaveStatus("idle");
    debouncedSaveRef.current?.schedule(currentSnapshot);
  }, [currentSnapshot, hasAnyDraftContent, isDirty, setupState]);

  useDirtyFormGuard(isDirty, () => debouncedSaveRef.current?.flush());

  // Save-status UI: phân giải qua resolveSaveStatus, giữ "đã lưu" tối thiểu 2s
  // ở lớp UI (Req 13.4, 13.5). Không đổi Storage_Contract.
  const saveStatus = useSaveStatus({
    saving: autoSaveStatus === "saving",
    lastSavedAt,
    dirty: isDirty,
  });

  useScrollToTopOnChange(currentStep, {
    targetRef: stepTopRef,
    focusRef: stepHeadingRef,
    enabled: setupState === "ready",
  });

  const handleCompleteSmartGoal = (destination: "/feasibility" | "/12-week-setup") => {
    const specificGoalStatement = smartData.specific.goal_statement.trim();
    const measurableTarget = parseNumberInput(smartData.measurable.target_value);
    const weeklyHours = parseNumberInput(smartData.achievable.weekly_time_commitment_hours);
    const measurableBaseline = parseNumberInput(smartData.measurable.baseline_value);
    const targetWeeks = parseNumberInput(smartData.timeBound.target_weeks);

    if (specificGoalStatement.length < 10) {
      return;
    }
    if (measurableTarget === undefined || weeklyHours === undefined) {
      return;
    }
    if (measurableBaseline !== undefined && measurableTarget <= measurableBaseline) {
      return;
    }

    const currentUserData = getUserData();
    if (hasReachedLimit(currentUserData, "maxActiveGoals")) {
      setIsGoalLimitPaywallOpen(true);
      return;
    }

    const smartGoal: SmartGoal = buildSmartGoal({
      focusArea,
      specificGoalStatement: smartData.specific.goal_statement,
      measurableMetricName: smartData.measurable.metric_name,
      measurableBaselineValue: measurableBaseline,
      measurableTargetValue: measurableTarget,
      achievableWeeklyTimeCommitmentHours: weeklyHours,
      achievableRequiredSkills: normalizeListInput(smartData.achievable.required_skills),
      achievableSupportResources: normalizeListInput(smartData.achievable.support_resources),
      relevantMotivationReason: smartData.relevant.motivation_reason,
      relevantLifeDimensionAlignment: smartData.relevant.life_dimension_alignment,
      timeBoundTargetDate: smartData.timeBound.mode === "date" ? smartData.timeBound.target_date : undefined,
      timeBoundTargetWeeks: smartData.timeBound.mode === "weeks" ? targetWeeks : undefined,
    });

    const finalSnapshot = JSON.stringify(smartGoal);
    debouncedSaveRef.current?.cancel();
    localStorage.setItem(APP_STORAGE_KEYS.pendingSmartGoal, finalSnapshot);
    setLastSavedSnapshot(finalSnapshot);
    setLastSavedAt(new Date());
    setAutoSaveStatus("saved");
    const finalQuality = evaluateSmartGoalQuality(smartGoal);

    if (destination === "/12-week-setup") {
      const wheelScore = getScoredLifeArea(currentUserData, focusArea)?.score ?? 6;
      const quickFeasibilityResult = buildQuickPlanFeasibilityResult(wheelScore, {
        smartGoalQualityLevel: finalQuality.level,
        goalArchetype: archetype,
      });

      localStorage.setItem(APP_STORAGE_KEYS.pendingFeasibilityResult, JSON.stringify(quickFeasibilityResult));
      localStorage.setItem(
        APP_STORAGE_KEYS.pendingFeasibilityAnswers,
        JSON.stringify(buildDefaultFeasibilityAnswers()),
      );
      localStorage.setItem("feasibilityActiveGoal", finalSnapshot);
      localStorage.removeItem("feasibilityBackupAnswers");
      localStorage.removeItem("feasibilityBackupResult");

      trackAnalyticsEvent("feasibility_quick_plan_default_created", {
        focus_area: focusArea,
        result_type: quickFeasibilityResult.resultType,
        adjusted_score: quickFeasibilityResult.adjustedScore,
        plan_load: quickFeasibilityResult.planLoad,
      });
    }

    trackAnalyticsEvent("smart_goal_created", {
      focus_area: focusArea,
      target_mode: smartData.timeBound.mode,
      target_weeks: smartData.timeBound.mode === "weeks" ? targetWeeks : undefined,
      has_baseline: measurableBaseline !== undefined,
      weekly_hours: weeklyHours,
      quality_level: finalQuality.level,
      score_bucket: getQualityScoreBucket(finalQuality.overallScore),
      goal_archetype: archetype,
      archetype_overridden: isArchetypeOverridden,
      next_step: destination === "/12-week-setup" ? "quick_plan" : "feasibility",
    });

    setPostSmartGoalDestination(destination);
    setShowCompletionBridge(true);
  };

  const focusInvalidCurrentStep = useCallback(
    (stepKey: SmartStepKey) => {
      setTimeout(() => {
        const targetSelector =
          stepKey === "specific"
            ? "#smart-specific"
            : stepKey === "measurable"
              ? smartData.measurable.metric_name.trim().length === 0
                ? "#smart-metric-name"
                : "#smart-target"
              : stepKey === "achievable"
                ? "#smart-weekly-hours-slider"
                : stepKey === "relevant"
                  ? "#smart-relevant-reason"
                  : smartData.timeBound.mode === "date"
                    ? "#smart-target-date"
                    : "#smart-target-weeks-slider";

        const targetElement = document.querySelector<HTMLElement>(targetSelector);
        if (!targetElement) return;

        targetElement.scrollIntoView?.({ behavior: "smooth", block: "center" });
        targetElement.focus({ preventScroll: true });
      }, 30);
    },
    [smartData.measurable.metric_name, smartData.timeBound.mode],
  );

  const handleValidatedAction = (action: () => void) => {
    if (!isCurrentStepValid) {
      setAttemptedSubmit(true);
      focusInvalidCurrentStep(currentStepKey);
      return;
    }
    action();
  };

  const handleCreateQuickPlan = () => handleCompleteSmartGoal("/12-week-setup");
  const handleGoToFeasibility = () => handleCompleteSmartGoal("/feasibility");
  const handleGoToFeasibilityClick = () => handleValidatedAction(handleGoToFeasibility);

  const handleNext = () => {
    handleValidatedAction(() => {
      if (currentStep < totalSteps - 1) {
        setAttemptedSubmit(false);
        setCurrentStep(currentStep + 1);
        return;
      }

      handleCreateQuickPlan();
    });
  };

  const handleBack = () => {
    setAttemptedSubmit(false);
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      return;
    }

    // When going back from the first step, clear the focus area selection
    // to prevent circular navigation back to life-insight
    localStorage.removeItem(APP_STORAGE_KEYS.selectedFocusArea);
    navigate("/life-insight");
  };

  const handleJumpToStep = (stepKey: SmartStepKey) => {
    const nextStep = SMART_STEPS.findIndex((step) => step.key === stepKey);
    if (nextStep >= 0) {
      setAttemptedSubmit(false);
      setCurrentStep(nextStep);
    }
  };

  const handleApplyStarterForStep = (stepKey: SmartStepKey, customText?: string) => {
    setSmartData((previous) => {
      switch (stepKey) {
        case "specific":
          return {
            ...previous,
            specific: {
              goal_statement: customText || smartGoalStarter.specificGoalStatement,
            },
          };
        case "measurable":
          return {
            ...previous,
            measurable: {
              metric_name: smartGoalStarter.metricName,
              baseline_value: smartGoalStarter.baselineValue,
              target_value: smartGoalStarter.targetValue,
            },
          };
        case "achievable":
          return {
            ...previous,
            achievable: {
              weekly_time_commitment_hours: smartGoalStarter.weeklyHours,
              required_skills: smartGoalStarter.requiredSkills,
              support_resources: smartGoalStarter.supportResources,
            },
          };
        case "relevant":
          return {
            ...previous,
            relevant: {
              motivation_reason: customText || smartGoalStarter.motivationReason,
              life_dimension_alignment: smartGoalStarter.lifeDimensionAlignment,
            },
          };
        case "timeBound":
          return {
            ...previous,
            timeBound: {
              mode: "weeks",
              target_date: "",
              target_weeks: smartGoalStarter.targetWeeks,
            },
          };
        default:
          return previous;
      }
    });
  };

  const renderCurrentStepFields = () => {
    switch (currentStepKey) {
      case "specific":
        return (
          <SpecificStep
            smartData={smartData}
            setSmartData={setSmartData}
            showError={shouldShowCurrentStepError}
            archetype={archetype}
            inferredArchetype={inferredArchetype}
            isArchetypeOverridden={isArchetypeOverridden}
            onArchetypeChange={(next) => setArchetypeOverride(next)}
            onArchetypeResetToInferred={() => setArchetypeOverride(null)}
            intentArchetype={intentArchetype}
            focusArea={focusArea}
          />
        );
      case "measurable":
        return (
          <MeasurableStep
            smartData={smartData}
            setSmartData={setSmartData}
            currentStepHasDraftContent={currentStepHasDraftContent}
            intentMetricHint={intentMetricHint}
            intentArchetype={intentArchetype}
            archetype={archetype}
            focusArea={focusArea}
          />
        );
      case "achievable":
        return (
          <AchievableStep
            smartData={smartData}
            setSmartData={setSmartData}
            currentStepHasDraftContent={currentStepHasDraftContent}
            archetype={archetype}
            focusArea={focusArea}
          />
        );
      case "relevant":
        return (
          <RelevantStep
            smartData={smartData}
            setSmartData={setSmartData}
            currentStepHasDraftContent={currentStepHasDraftContent}
            archetype={archetype}
            focusArea={focusArea}
          />
        );
      case "timeBound":
        return (
          <TimeBoundStep
            smartData={smartData}
            setSmartData={setSmartData}
            currentStepHasDraftContent={currentStepHasDraftContent}
            focusArea={focusArea}
          />
        );
      default:
        return null;
    }
  };

  if (setupState === "checking") {
    return (
      <GuidedFlowShell step={3} onExit={() => navigate("/")}>
        <ScreenGuide {...SCREEN_GUIDES.smartGoal} autoOpen />
        <FormSkeleton aria-label="Đang chuẩn bị bước viết mục tiêu" />
      </GuidedFlowShell>
    );
  }

  if (setupState === "needs_life_balance") {
    return (
      <>
        <ScreenGuide {...SCREEN_GUIDES.smartGoal} autoOpen />
        <GuidedFlowLockedGate
          step={3}
          title="Bắt đầu từ bức tranh hiện tại"
          description="Mục tiêu sát với bạn hơn khi có điểm 8 mảng cuộc sống. Việc này mất khoảng 3 phút."
          primaryLabel="Bắt đầu chấm điểm"
          onPrimaryAction={() => navigate("/onboarding")}
          onSecondaryAction={() => navigate("/")}
        />
      </>
    );
  }

  if (setupState === "needs_life_insight") {
    return (
      <>
        <ScreenGuide {...SCREEN_GUIDES.smartGoal} autoOpen />
        <GuidedFlowLockedGate
          step={3}
          title="Chọn trọng tâm trước"
          description="Đã có điểm cân bằng nhưng chưa chọn mảng trọng tâm. Chọn một mảng rồi quay lại viết mục tiêu."
          primaryLabel="Chọn trọng tâm"
          onPrimaryAction={() => navigate("/life-insight")}
          onSecondaryAction={() => navigate("/")}
        />
      </>
    );
  }

  const stepNextLabels: Record<SmartStepKey, string> = {
    specific: "Tiếp: chọn con số",
    measurable: "Tiếp: thời gian",
    achievable: "Tiếp: lý do",
    relevant: "Tiếp: thời hạn",
    timeBound: "Tạo kế hoạch nhanh",
  };
  const isFinalStep = currentStepKey === "timeBound";
  const focusAreaLabel = getLifeAreaLabel(focusArea);
  const savedLabel = saveStatus === "saving" ? "Đang lưu..." : "Đã lưu";

  return (
    <GuidedFlowShell
      step={3}
      savedLabel={savedLabel}
      onExit={() => navigate("/")}
      footer={
        <div
          data-smart-mobile-action-bar="true"
          className={
            isFinalStep
              ? "flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5"
              : "flex w-full items-center justify-between gap-2.5"
          }
        >
          <div className={isFinalStep ? "flex items-center gap-2 sm:contents" : "contents"}>
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              className="h-11 shrink-0 bg-app-surface px-3 sm:px-4"
              aria-label="Quay lại"
            >
              <ArrowLeft className="size-[18px]" aria-hidden="true" />
              <span className="hidden sm:inline">Quay lại</span>
            </Button>

            {isFinalStep ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleGoToFeasibilityClick}
                className="h-11 flex-1 bg-app-surface px-3.5 text-[14px] sm:ml-auto sm:flex-none"
              >
                Kiểm tra khả thi
              </Button>
            ) : null}
          </div>

          <Button
            type="button"
            size="lg"
            onClick={handleNext}
            className={isFinalStep ? "w-full sm:w-auto" : undefined}
          >
            {stepNextLabels[currentStepKey]}
          </Button>
        </div>
      }
    >
      <ScreenGuide {...SCREEN_GUIDES.smartGoal} autoOpen />
      <UpgradePaywallDialog
        open={isGoalLimitPaywallOpen}
        onOpenChange={setIsGoalLimitPaywallOpen}
        context="plan"
        currentPlan={getCurrentPlan(getUserData())}
        title="Bạn đã có 3 mục tiêu"
        description="Nâng cấp Plus để tạo thêm mục tiêu. Dữ liệu hiện có vẫn được giữ nguyên."
        source="paywall_dialog"
      />

      <div ref={stepTopRef} className="space-y-6">
        <div
          data-testid="smart-goal-handoff-card"
          className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-app-ink-muted"
        >
          <span>Câu {currentStep + 1} trên {totalSteps}</span>
          <span>
            Mảng: <strong className="font-semibold text-app-ink">{focusAreaLabel}</strong> ·{" "}
            {smartGoalStarter.metricName} · 12 tuần
          </span>
        </div>

        <SmartGoalStepShell
          step={currentStepData}
          headingRef={stepHeadingRef}
          starterPreview={currentStarterPreview}
          showReview={isFinalStep}
          currentStepError={shouldShowCurrentStepError ? currentStepError : null}
          currentStepSoftWarning={currentStepSoftWarning}
          qualityFeedback={qualityFeedback}
          smartData={smartData}
          onApplyStarter={(transformedText) => handleApplyStarterForStep(currentStepKey, transformedText)}
          onJumpToStep={handleJumpToStep}
        >
          {renderCurrentStepFields()}
        </SmartGoalStepShell>

        {/* 3-year vision soft prompt (matches mockup 17) */}
        {!isVisionPromptDismissed && currentStep === 0 ? (
          <section
            className="flex flex-col items-start gap-3 rounded-card bg-app-accent-soft px-4 py-3.5 text-[14px] text-app-ink sm:flex-row sm:items-center sm:px-5"
            aria-label="Tầm nhìn dài hạn"
          >
            <Telescope className="size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
            {aspirationalVision ? (
              <p className="min-w-0 flex-1 leading-relaxed">
                <strong className="font-semibold">Mục tiêu này phục vụ tầm nhìn 3 năm:</strong>{" "}
                {aspirationalVision.summary}
              </p>
            ) : (
              <>
                <p className="min-w-0 flex-1 leading-relaxed">
                  Muốn neo mục tiêu vào bức tranh 3 năm của bạn?
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    to="/vision"
                    className="inline-flex h-10 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-3.5 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  >
                    Mở tầm nhìn
                  </Link>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center px-2.5 text-[14px] font-medium text-app-ink-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    onClick={() => setIsVisionPromptDismissed(true)}
                  >
                    Bỏ qua
                  </button>
                </div>
              </>
            )}
          </section>
        ) : null}
      </div>

      {showCompletionBridge && (
        <CompletionBridge
          smartData={smartData}
          focusArea={focusArea}
          onContinue={() => navigate(postSmartGoalDestination)}
          onCheckFeasibility={
            postSmartGoalDestination === "/feasibility"
              ? () => navigate(postSmartGoalDestination)
              : undefined
          }
        />
      )}
    </GuidedFlowShell>
  );
}
