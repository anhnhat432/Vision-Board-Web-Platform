import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";

import {
  evaluateSmartGoalQuality,
  type GoalArchetype,
  inferGoalArchetype,
  type PendingSMARTGoal,
  parsePendingSMARTGoal,
  parseSmartGoal,
} from "@/lib/smart-goal";
import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { GuidedFlowLockedGate, GuidedFlowShell } from "../components/shared/GuidedFlowShell";
import { Button } from "../components/ui/button";
import { FormSkeleton } from "../components/ui/skeleton";
import { useDirtyFormGuard } from "../hooks/useDirtyFormGuard";
import { useSaveStatus } from "../hooks/useSaveStatus";
import { useScrollToTopOnChange } from "../hooks/useScrollToTopOnChange";
import { trackAnalyticsEvent } from "../utils/analytics";
import { getScoredLifeArea, hasRealLifeBalance } from "../utils/core-flow-guard";
import { APP_STORAGE_KEYS, getUserData } from "../utils/storage";
import { FeasibilityStepShell } from "./FeasibilityCheck/components/FeasibilityStepShell";
import { ResultStep } from "./FeasibilityCheck/components/ResultStep";
import { QUESTIONS } from "./FeasibilityCheck/constants";
import {
  ADVANCED_QUESTION_IDS,
  buildPendingFeasibilityResult,
  buildFeasibilityAnswersWithDefaults,
  buildResult,
  CORE_QUESTION_IDS,
  getAnsweredQuestionCount,
  hasCompleteFeasibilityAnswers,
} from "./FeasibilityCheck/helpers";
import type { PendingFeasibilityResult, ResultData, SmartGoalQualityBridge } from "./FeasibilityCheck/types";

type FeasibilitySetupState = "checking" | "needs_life_balance" | "needs_life_insight" | "needs_smart_goal" | "ready";

type FlushableDebouncedSave<T> = {
  schedule: (value: T) => void;
  flush: () => void;
  cancel: () => void;
};

const CORE_QUESTIONS = QUESTIONS.filter((question) => question.tier === "core");
const ALL_QUESTION_IDS = QUESTIONS.map((question) => question.id);

function hasAdvancedAnswerDraft(answers: Record<number, string | null | undefined>): boolean {
  return ADVANCED_QUESTION_IDS.some((questionId) => {
    const answer = answers[questionId];
    return typeof answer === "string" && answer.trim().length > 0;
  });
}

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

export function FeasibilityCheck() {
  const navigate = useNavigate();
  const hasGuardedRef = useRef(false);
  const [setupState, setSetupState] = useState<FeasibilitySetupState>("checking");
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("saved");
  const [showRestoreBanner, setShowRestoreBanner] = useState(false);
  const [showAdvancedQuestions, setShowAdvancedQuestions] = useState(false);
  const [focusArea, setFocusArea] = useState<string>("");
  const [wheelScore, setWheelScore] = useState<number | null>(null);
  const [pendingGoal, setPendingGoal] = useState<PendingSMARTGoal | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const questionTopRef = useRef<HTMLDivElement | null>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const smartGoalQualityLevelRef: MutableRefObject<SmartGoalQualityBridge | undefined> = useRef(undefined);
  const goalArchetypeRef: MutableRefObject<GoalArchetype | undefined> = useRef(undefined);

  useEffect(() => {
    if (hasGuardedRef.current) return;
    hasGuardedRef.current = true;

    const storedFocusArea = localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea);
    const draft = localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal);
    const data = getUserData();

    if (!hasRealLifeBalance(data)) {
      setSetupState("needs_life_balance");
      return;
    }

    if (!storedFocusArea) {
      setSetupState("needs_life_insight");
      return;
    }

    if (!draft) {
      setSetupState("needs_smart_goal");
      return;
    }

    // Kiểm tra xem mục tiêu đang được đánh giá khả thi có bị thay đổi không
    const activeGoalRaw = localStorage.getItem("feasibilityActiveGoal");
    const isNewGoal = !activeGoalRaw || activeGoalRaw !== draft;

    if (isNewGoal) {
      // Sao lưu câu trả lời cũ trước khi xóa
      const oldAnswers = localStorage.getItem(APP_STORAGE_KEYS.pendingFeasibilityAnswers);
      const oldResult = localStorage.getItem(APP_STORAGE_KEYS.pendingFeasibilityResult);
      if (oldAnswers) {
        localStorage.setItem("feasibilityBackupAnswers", oldAnswers);
        setShowRestoreBanner(true);
      }
      if (oldResult) {
        localStorage.setItem("feasibilityBackupResult", oldResult);
      }

      // Xóa kết quả và câu trả lời cũ trong localStorage
      localStorage.removeItem(APP_STORAGE_KEYS.pendingFeasibilityResult);
      localStorage.removeItem(APP_STORAGE_KEYS.pendingFeasibilityAnswers);
      // Cập nhật mục tiêu đang hoạt động hiện tại
      localStorage.setItem("feasibilityActiveGoal", draft);
    } else {
      // Nếu không phải goal mới, xem có backup cũ chưa được xử lý không để dọn dẹp
      localStorage.removeItem("feasibilityBackupAnswers");
      localStorage.removeItem("feasibilityBackupResult");
    }

    let parsedDraft: unknown;
    try {
      parsedDraft = JSON.parse(draft);
    } catch {
      setSetupState("needs_smart_goal");
      return;
    }

    const normalizedSmartGoal = parseSmartGoal(parsedDraft, storedFocusArea);
    if (normalizedSmartGoal) {
      localStorage.setItem(APP_STORAGE_KEYS.pendingSmartGoal, JSON.stringify(normalizedSmartGoal));
      const qualityResult = evaluateSmartGoalQuality(normalizedSmartGoal);
      smartGoalQualityLevelRef.current = qualityResult.level;
      goalArchetypeRef.current = inferGoalArchetype({
        domain: normalizedSmartGoal.domain,
        focusArea: storedFocusArea,
        goalStatement: normalizedSmartGoal.specific?.goal_statement,
        metricName: normalizedSmartGoal.measurable?.metric_name,
        metricUnit: normalizedSmartGoal.measurable?.metric_unit,
      });
    }

    const normalizedPendingGoal = parsePendingSMARTGoal(normalizedSmartGoal ?? parsedDraft, storedFocusArea);

    if (!normalizedPendingGoal) {
      setSetupState("needs_smart_goal");
      return;
    }

    const areaData = getScoredLifeArea(data, storedFocusArea);

    if (!areaData) {
      setSetupState("needs_life_insight");
      return;
    }

    if (!isNewGoal) {
      const savedAnswers = localStorage.getItem(APP_STORAGE_KEYS.pendingFeasibilityAnswers);
      if (savedAnswers) {
        try {
          const parsed = JSON.parse(savedAnswers);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            const restoredAnswers = parsed as Record<number, string>;
            setAnswers(restoredAnswers);
            setShowAdvancedQuestions(hasAdvancedAnswerDraft(restoredAnswers));
            setLastSavedSnapshot(JSON.stringify(restoredAnswers));
            setLastSavedAt(new Date());
          }
        } catch {
          // Ignore malformed draft.
        }
      }

      const savedResult = localStorage.getItem(APP_STORAGE_KEYS.pendingFeasibilityResult);
      if (savedResult) {
        try {
          const parsedResult = JSON.parse(savedResult);
          if (parsedResult && typeof parsedResult === "object") {
            const resultData: ResultData = {
              type: parsedResult.resultType ?? parsedResult.type,
              title: parsedResult.resultTitle ?? parsedResult.title,
              summary: parsedResult.resultSummary ?? parsedResult.summary,
              recommendation: parsedResult.recommendation,
              readinessScore: parsedResult.readinessScore,
              adjustedScore: parsedResult.adjustedScore,
              wheelScore: parsedResult.wheelScore,
              diagnosticScore: parsedResult.diagnosticScore,
              maxDiagnosticScore: parsedResult.maxDiagnosticScore,
              axisScores: parsedResult.axisScores ?? [],
              bottleneck: parsedResult.bottleneck,
              planLoad: parsedResult.planLoad,
              weeklyCapacity: parsedResult.weeklyCapacity,
              firstWeekGuidance: parsedResult.firstWeekGuidance,
              scopeRecommendation: parsedResult.scopeRecommendation,
              smartGoalQualityLevel: parsedResult.smartGoalQualityLevel,
              smartGoalQualityNote: parsedResult.smartGoalQualityNote,
              savedAt: parsedResult.savedAt,
            };
            setResult(resultData);
          }
        } catch {
          // Ignore malformed result.
        }
      }
    }

    setFocusArea(storedFocusArea);
    setWheelScore(areaData.score);
    setPendingGoal(normalizedPendingGoal);
    setSetupState("ready");
  }, []);

  const answeredCount = Object.keys(answers).length;
  const currentAnswersSnapshot = useMemo(() => JSON.stringify(answers), [answers]);
  const isDirty = setupState === "ready" && answeredCount > 0 && currentAnswersSnapshot !== lastSavedSnapshot;
  const debouncedSaveRef = useRef<FlushableDebouncedSave<string> | null>(null);

  const saveAnswersSnapshot = useCallback((snapshot: string) => {
    setAutoSaveStatus("saving");
    localStorage.setItem(APP_STORAGE_KEYS.pendingFeasibilityAnswers, snapshot);
    setLastSavedSnapshot(snapshot);
    setLastSavedAt(new Date());
    setAutoSaveStatus("saved");
  }, []);

  if (!debouncedSaveRef.current) {
    debouncedSaveRef.current = createFlushableDebouncedSave(saveAnswersSnapshot, 400);
  }

  useEffect(() => {
    if (setupState !== "ready") return;
    if (answeredCount === 0) return;
    if (!isDirty) {
      setAutoSaveStatus("saved");
      return;
    }

    setAutoSaveStatus("idle");
    debouncedSaveRef.current?.schedule(currentAnswersSnapshot);
  }, [answeredCount, currentAnswersSnapshot, isDirty, setupState]);

  useDirtyFormGuard(isDirty, () => debouncedSaveRef.current?.flush());

  // Save-status UI: phân giải qua resolveSaveStatus, giữ "đã lưu" tối thiểu 2s
  // ở lớp UI (Req 13.4, 13.5). Không đổi Storage_Contract.
  const saveStatus = useSaveStatus({
    saving: autoSaveStatus === "saving",
    lastSavedAt,
    dirty: isDirty,
  });

  const activeQuestions = showAdvancedQuestions ? QUESTIONS : CORE_QUESTIONS;

  useEffect(() => {
    if (currentStep < activeQuestions.length) return;
    setCurrentStep(Math.max(activeQuestions.length - 1, 0));
  }, [activeQuestions.length, currentStep]);

  useScrollToTopOnChange(currentStep, {
    targetRef: questionTopRef,
    focusRef: questionHeadingRef,
    enabled: setupState === "ready" && Boolean(pendingGoal && wheelScore !== null && !result),
  });

  if (setupState === "checking") {
    return (
      <GuidedFlowShell step={4} onExit={() => navigate("/")}>
        <ScreenGuide {...SCREEN_GUIDES.feasibility} autoOpen />
        <FormSkeleton aria-label="Đang chuẩn bị bước kiểm tra khả thi" />
      </GuidedFlowShell>
    );
  }

  if (setupState === "needs_life_balance") {
    return (
      <>
        <ScreenGuide {...SCREEN_GUIDES.feasibility} autoOpen />
        <GuidedFlowLockedGate
          step={4}
          title="Cần một mục tiêu để kiểm tra"
          description="Chấm 8 mảng và viết mục tiêu trước, rồi quay lại đây."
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
        <ScreenGuide {...SCREEN_GUIDES.feasibility} autoOpen />
        <GuidedFlowLockedGate
          step={4}
          title="Chọn trọng tâm trước"
          description="Bạn đã có điểm 8 mảng nhưng chưa chọn mảng trọng tâm. Chọn một mảng rồi quay lại đây."
          primaryLabel="Chọn trọng tâm"
          onPrimaryAction={() => navigate("/life-insight")}
          onSecondaryAction={() => navigate("/")}
        />
      </>
    );
  }

  if (setupState === "needs_smart_goal" || !pendingGoal || wheelScore === null) {
    return (
      <>
        <ScreenGuide {...SCREEN_GUIDES.feasibility} autoOpen />
        <GuidedFlowLockedGate
          step={4}
          title="Cần một mục tiêu để kiểm tra"
          description="Chấm 8 mảng và viết mục tiêu trước, rồi quay lại đây."
          primaryLabel="Viết mục tiêu"
          onPrimaryAction={() => navigate("/smart-goal-setup")}
          onSecondaryAction={() => navigate("/")}
        />
      </>
    );
  }

  const currentQuestion = activeQuestions[currentStep] ?? activeQuestions[0] ?? QUESTIONS[0];
  const totalSteps = activeQuestions.length;
  const selectedAnswer = answers[currentQuestion.id];
  const activeQuestionIds = activeQuestions.map((question) => question.id);
  const requiredQuestionIds = showAdvancedQuestions ? ALL_QUESTION_IDS : CORE_QUESTION_IDS;
  const answeredQuestionCount = getAnsweredQuestionCount(answers, activeQuestionIds);

  const handleAnswerChange = (value: string) => {
    setAnswers((currentAnswers) => ({ ...currentAnswers, [currentQuestion.id]: value }));
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleNext = () => {
    if (!selectedAnswer) return;

    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
      return;
    }

    if (!hasCompleteFeasibilityAnswers(answers, requiredQuestionIds)) {
      return;
    }

    const completedAnswers = buildFeasibilityAnswersWithDefaults(answers);
    setAnswers(completedAnswers);
    setResult(
      buildResult(completedAnswers, wheelScore, {
        smartGoalQualityLevel: smartGoalQualityLevelRef.current,
        goalArchetype: goalArchetypeRef.current,
      }),
    );
  };

  const handleContinueToPlan = () => {
    if (!result) return;

    const pendingFeasibilityResult: PendingFeasibilityResult = buildPendingFeasibilityResult(result);
    const finalAnswers = buildFeasibilityAnswersWithDefaults(answers);

    const finalAnswersSnapshot = JSON.stringify(finalAnswers);
    debouncedSaveRef.current?.cancel();
    localStorage.setItem(APP_STORAGE_KEYS.pendingFeasibilityResult, JSON.stringify(pendingFeasibilityResult));
    localStorage.setItem(APP_STORAGE_KEYS.pendingFeasibilityAnswers, finalAnswersSnapshot);
    setLastSavedSnapshot(finalAnswersSnapshot);
    setLastSavedAt(new Date());
    setAutoSaveStatus("saved");
    trackAnalyticsEvent("feasibility_completed", {
      focus_area: focusArea,
      result_type: result.type,
      readiness_score: result.readinessScore,
      adjusted_score: result.adjustedScore,
      bottleneck_axis: result.bottleneck.axis,
      plan_load: result.planLoad,
      weekly_capacity: result.weeklyCapacity,
      answer_count: requiredQuestionIds.length,
    });

    toast.success("Đã kiểm tra tính thực tế", {
      description: "Tiếp tục thiết kế kế hoạch 12 tuần.",
    });

    navigate("/12-week-setup");
  };

  const handleRestoreAnswers = () => {
    const backupAnswers = localStorage.getItem("feasibilityBackupAnswers");
    const backupResult = localStorage.getItem("feasibilityBackupResult");

    if (backupAnswers) {
      try {
        const parsed = JSON.parse(backupAnswers);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const restoredAnswers = parsed as Record<number, string>;
          setAnswers(restoredAnswers);
          setShowAdvancedQuestions(hasAdvancedAnswerDraft(restoredAnswers));
          setLastSavedSnapshot(backupAnswers);
          setLastSavedAt(new Date());
          localStorage.setItem(APP_STORAGE_KEYS.pendingFeasibilityAnswers, backupAnswers);
        }
      } catch {
        // Ignore
      }
    }

    if (backupResult) {
      try {
        const parsedResult = JSON.parse(backupResult);
        if (parsedResult && typeof parsedResult === "object") {
          const resultData: ResultData = {
            type: parsedResult.resultType ?? parsedResult.type,
            title: parsedResult.resultTitle ?? parsedResult.title,
            summary: parsedResult.resultSummary ?? parsedResult.summary,
            recommendation: parsedResult.recommendation,
            readinessScore: parsedResult.readinessScore,
            adjustedScore: parsedResult.adjustedScore,
            wheelScore: parsedResult.wheelScore,
            diagnosticScore: parsedResult.diagnosticScore,
            maxDiagnosticScore: parsedResult.maxDiagnosticScore,
            axisScores: parsedResult.axisScores ?? [],
            bottleneck: parsedResult.bottleneck,
            planLoad: parsedResult.planLoad,
            weeklyCapacity: parsedResult.weeklyCapacity,
            firstWeekGuidance: parsedResult.firstWeekGuidance,
            scopeRecommendation: parsedResult.scopeRecommendation,
            smartGoalQualityLevel: parsedResult.smartGoalQualityLevel,
            smartGoalQualityNote: parsedResult.smartGoalQualityNote,
            savedAt: parsedResult.savedAt,
          };
          setResult(resultData);
          localStorage.setItem(APP_STORAGE_KEYS.pendingFeasibilityResult, backupResult);
        }
      } catch {
        // Ignore
      }
    }

    localStorage.removeItem("feasibilityBackupAnswers");
    localStorage.removeItem("feasibilityBackupResult");
    setShowRestoreBanner(false);
    toast.success("Đã khôi phục các câu trả lời khả thi trước đó.");
  };

  const handleDiscardBackup = () => {
    localStorage.removeItem("feasibilityBackupAnswers");
    localStorage.removeItem("feasibilityBackupResult");
    setShowRestoreBanner(false);
  };

  const handleAdjustGoal = () => {
    navigate("/smart-goal-setup");
  };

  const handleAdvancedToggle = () => {
    const currentQuestionId = currentQuestion.id;
    const nextShowAdvanced = !showAdvancedQuestions;
    const nextQuestions = nextShowAdvanced ? QUESTIONS : CORE_QUESTIONS;
    const nextStep = nextQuestions.findIndex((question) => question.id === currentQuestionId);

    setShowAdvancedQuestions(nextShowAdvanced);
    setCurrentStep(nextStep >= 0 ? nextStep : Math.min(currentStep, nextQuestions.length - 1));
  };

  const savedLabel = saveStatus === "saving" ? "Đang lưu..." : "Đã lưu";
  const resultAnswers = buildFeasibilityAnswersWithDefaults(answers);

  if (result) {
    return (
      <GuidedFlowShell
        step={4}
        savedLabel={savedLabel}
        onExit={() => navigate("/")}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleAdjustGoal}
              className="h-11 bg-app-surface px-4 text-[14px]"
            >
              Sửa mục tiêu
            </Button>
            <Button type="button" size="lg" onClick={handleContinueToPlan}>
              Lập kế hoạch
            </Button>
          </>
        }
      >
        <ScreenGuide {...SCREEN_GUIDES.feasibility} autoOpen />
        <ResultStep
          result={result}
          focusArea={focusArea}
          pendingGoal={pendingGoal}
          onContinue={handleContinueToPlan}
          onAdjustGoal={handleAdjustGoal}
          answers={resultAnswers}
        />
      </GuidedFlowShell>
    );
  }

  const isFirstQuestion = currentStep === 0;
  const isLastQuestion = currentStep === totalSteps - 1;

  return (
    <GuidedFlowShell
      step={4}
      savedLabel={savedLabel}
      onExit={() => navigate("/")}
      footer={
        <div data-feasibility-mobile-action-bar className="flex w-full items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            disabled={isFirstQuestion}
            className="h-11 bg-app-surface px-3 sm:px-4"
            aria-label="Quay lại"
          >
            <ArrowLeft className="size-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Quay lại</span>
          </Button>

          <Button
            type="button"
            size="lg"
            onClick={handleNext}
            disabled={!selectedAnswer}
            aria-describedby={!selectedAnswer ? `feasibility-question-${currentQuestion.id}-next-hint` : undefined}
          >
            {isLastQuestion ? "Xem phân tích khả thi" : "Tiếp theo"}
          </Button>
        </div>
      }
    >
      <ScreenGuide {...SCREEN_GUIDES.feasibility} autoOpen />

      <div className="space-y-6">
        {showRestoreBanner ? (
          <div className="flex flex-col gap-3 rounded-card bg-[color:var(--color-warning-bg)] px-4 py-3.5 text-[14px] text-[color:var(--color-warning-fg)] sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="font-semibold">Phát hiện câu trả lời cũ</p>
              <p className="text-[13px] leading-relaxed">
                Bạn vừa cập nhật mục tiêu SMART. Bạn có muốn khôi phục các câu trả lời khả thi trước đó không?
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleDiscardBackup} className="bg-app-surface">
                Bỏ qua
              </Button>
              <Button type="button" size="sm" onClick={handleRestoreAnswers}>
                Khôi phục
              </Button>
            </div>
          </div>
        ) : null}

        <FeasibilityStepShell
          currentQuestion={currentQuestion}
          currentStep={currentStep}
          totalSteps={totalSteps}
          answeredQuestionCount={answeredQuestionCount}
          selectedAnswer={selectedAnswer}
          onAnswerChange={handleAnswerChange}
          onBack={handleBack}
          onNext={handleNext}
          targetRef={questionTopRef}
          headingRef={questionHeadingRef}
          hideActionBar
        />

        <p className="text-[14px] leading-relaxed text-app-ink-muted">
          Mục tiêu: {pendingGoal.specific.replace(/[.。]+$/, "")}.{" "}
          <Link to="/smart-goal-setup" className="font-semibold text-app-accent hover:underline">
            Sửa
          </Link>
        </p>

        <div className="flex flex-col items-start gap-3 rounded-card bg-app-accent-soft px-4 py-3.5 text-[14px] text-app-ink sm:flex-row sm:items-center sm:px-5">
          <SlidersHorizontal className="size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
          <p className="flex-1 leading-relaxed">
            {showAdvancedQuestions
              ? "Đang mở đầy đủ 7 câu về thời gian, năng lượng, tự tin, độ rõ ràng, trở ngại, thói quen và nguồn lực."
              : "Muốn kết quả sát hơn? Trả lời thêm 4 câu về trở ngại, thói quen và nguồn lực."}
          </p>
          <button
            type="button"
            onClick={handleAdvancedToggle}
            aria-expanded={showAdvancedQuestions}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold leading-tight text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            {showAdvancedQuestions ? "Ẩn nâng cao" : "Mở nâng cao"}
          </button>
        </div>
      </div>
    </GuidedFlowShell>
  );
}
