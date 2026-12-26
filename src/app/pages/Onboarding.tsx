import {
  Briefcase,
  Compass,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  type LucideIcon,
  Sprout,
  Users,
  Wallet,
  Wind,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { GuidedFlowShell } from "../components/shared/GuidedFlowShell";
import { LifeWheelRadar } from "../components/shared/LifeWheelRadar";
import { MamArtwork, MamSpeechBubble } from "../components/shared/MascotArtwork";
import { InlineStatusMessage } from "../components/states/InlineStatusMessage";
import { Button } from "../components/ui/button";
import { useDirtyFormGuard } from "../hooks/useDirtyFormGuard";
import { useSaveStatus } from "../hooks/useSaveStatus";
import { useScrollToTopOnChange } from "../hooks/useScrollToTopOnChange";
import { trackAnalyticsEvent } from "../utils/analytics";
import { hasRealLifeBalance } from "../utils/core-flow-guard";
import { mergeOnboardingLifeAreas } from "../utils/onboarding-life-areas";
import { getLifeAreaLabel, getUserData, LIFE_AREAS, type LifeArea, updateWheelOfLife } from "../utils/storage";
import { ZenBreathingGate } from "./Onboarding/components/ZenBreathingGate";

type OnboardingStep = "welcome" | "assessment";
type AutoSaveDraftStatus = "idle" | "saving" | "saved";

const SCORE_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

const LIFE_AREA_ICON_MAP: Record<string, LucideIcon> = {
  Career: Briefcase,
  Finance: Wallet,
  Health: HeartPulse,
  Education: GraduationCap,
  Relationships: Users,
  Family: Home,
  "Personal Growth": Sprout,
  Leisure: Gamepad2,
};

function getCalmLifeAreaIcon(areaName: string): LucideIcon {
  return LIFE_AREA_ICON_MAP[areaName] ?? Compass;
}

export const ONBOARDING_DRAFT_STORAGE_KEY = "onboarding_draft";
const ONBOARDING_DRAFT_VERSION = 1;

const createDefaultOnboardingLifeAreas = () => LIFE_AREAS.map((area) => ({ ...area, score: 5 }));

type OnboardingDraft = {
  version: number;
  completed: boolean;
  step: OnboardingStep;
  lifeAreas: LifeArea[];
  reviewedAreaIndices: number[];
  updatedAt: string;
};

function normalizeDraftScore(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 5;
  return Math.min(10, Math.max(0, Math.round(value)));
}

function parseOnboardingDraft(raw: string | null): OnboardingDraft | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft> | null;
    if (!parsed || typeof parsed !== "object" || parsed.completed) return null;

    const lifeAreas = mergeOnboardingLifeAreas(parsed.lifeAreas, normalizeDraftScore);
    const reviewedAreaIndices = Array.isArray(parsed.reviewedAreaIndices)
      ? parsed.reviewedAreaIndices.filter(
          (index): index is number => Number.isInteger(index) && index >= 0 && index < lifeAreas.length,
        )
      : [];

    return {
      version: ONBOARDING_DRAFT_VERSION,
      completed: false,
      step: parsed.step === "assessment" ? "assessment" : "welcome",
      lifeAreas,
      reviewedAreaIndices: [...new Set(reviewedAreaIndices)],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function readOnboardingDraft(): OnboardingDraft | null {
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY);
  const draft = parseOnboardingDraft(raw);
  if (raw && !draft) window.localStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY);
  return draft;
}

function writeOnboardingDraft(draft: OnboardingDraft) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

function clearOnboardingDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY);
}

function createOnboardingDraft(
  step: OnboardingStep,
  lifeAreas: LifeArea[],
  reviewedAreaIndices: Set<number>,
): OnboardingDraft {
  return {
    version: ONBOARDING_DRAFT_VERSION,
    completed: false,
    step,
    lifeAreas: lifeAreas.map((area) => ({ ...area })),
    reviewedAreaIndices: [...reviewedAreaIndices],
    updatedAt: new Date().toISOString(),
  };
}

export function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState<OnboardingStep>("welcome");
  const [isReturning, setIsReturning] = useState(false);
  const [lifeAreas, setLifeAreas] = useState<LifeArea[]>(createDefaultOnboardingLifeAreas);
  const [reviewedAreaIndices, setReviewedAreaIndices] = useState<Set<number>>(new Set());
  const [isDirty, setIsDirty] = useState(false);
  const [availableDraft, setAvailableDraft] = useState<OnboardingDraft | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveDraftStatus>("saved");
  const flowTopRef = useRef<HTMLDivElement | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const [showBreathing, setShowBreathing] = useState(false);

  const guardedRef = useRef(false);
  useEffect(() => {
    if (guardedRef.current) return;
    guardedRef.current = true;
    const data = getUserData();
    if (hasRealLifeBalance(data)) {
      setIsReturning(true);
      setLifeAreas(data.currentWheelOfLife);
      setReviewedAreaIndices(new Set(data.currentWheelOfLife.map((_, index) => index)));
      clearOnboardingDraft();
      return;
    }

    setAvailableDraft(readOnboardingDraft());
  }, []);

  const averageScore = lifeAreas.reduce((sum, area) => sum + area.score, 0) / lifeAreas.length;
  const strongestArea = [...lifeAreas].sort((a, b) => b.score - a.score)[0];
  const growthArea = [...lifeAreas].sort((a, b) => a.score - b.score)[0];
  const reviewedAreaCount = reviewedAreaIndices.size;
  const remainingAreaCount = Math.max(0, lifeAreas.length - reviewedAreaCount);
  const canCompleteAssessment = remainingAreaCount === 0;

  useScrollToTopOnChange(step, {
    focusRef: flowTopRef,
    topOffset: 0,
  });

  const cancelPendingDraftSave = useCallback(() => {
    if (!autosaveTimerRef.current) return;
    window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = null;
  }, []);

  const markAreaReviewed = useCallback((index: number) => {
    setReviewedAreaIndices((current) => {
      const next = new Set(current);
      next.add(index);
      return next;
    });
  }, []);

  const handleScoreChangeWrapped = useCallback(
    (index: number, value: number[]) => {
      setLifeAreas((currentAreas) =>
        currentAreas.map((area, areaIndex) => (areaIndex === index ? { ...area, score: value[0] ?? 0 } : area)),
      );
      markAreaReviewed(index);
      setIsDirty(true);
    },
    [markAreaReviewed],
  );

  useEffect(() => {
    if (!isDirty) return;

    const draft = createOnboardingDraft(step, lifeAreas, reviewedAreaIndices);
    setAutoSaveStatus("saving");
    cancelPendingDraftSave();
    autosaveTimerRef.current = window.setTimeout(() => {
      writeOnboardingDraft(draft);
      setLastSavedAt(new Date());
      setAutoSaveStatus("saved");
      autosaveTimerRef.current = null;
    }, 500);

    return cancelPendingDraftSave;
  }, [cancelPendingDraftSave, isDirty, lifeAreas, reviewedAreaIndices, step]);

  useEffect(() => cancelPendingDraftSave, [cancelPendingDraftSave]);

  const flushDraft = useCallback(() => {
    if (!isDirty) return;
    cancelPendingDraftSave();
    writeOnboardingDraft(createOnboardingDraft(step, lifeAreas, reviewedAreaIndices));
  }, [cancelPendingDraftSave, isDirty, lifeAreas, reviewedAreaIndices, step]);

  useDirtyFormGuard(isDirty, flushDraft);

  const completeAssessment = () => {
    updateWheelOfLife(lifeAreas);
    clearOnboardingDraft();
    cancelPendingDraftSave();
    setAvailableDraft(null);
    setLastSavedAt(null);
    setAutoSaveStatus("saved");
    trackAnalyticsEvent("life_balance_completed", {
      source: "onboarding",
      area_count: lifeAreas.length,
      average_score: Number(averageScore.toFixed(1)),
      weakest_area: getLifeAreaLabel(growthArea.name),
      strongest_area: getLifeAreaLabel(strongestArea.name),
    });
    setIsDirty(false);
    navigate("/life-balance?tab=focus");
  };

  const handleComplete = () => {
    if (!canCompleteAssessment) return;
    completeAssessment();
  };

  const handleDeferAssessment = () => {
    completeAssessment();
  };

  const handleStartAssessment = () => {
    trackAnalyticsEvent("onboarding_started", {
      source: "onboarding",
      returning_user: isReturning,
    });
    trackAnalyticsEvent("life_balance_started", {
      source: "onboarding",
      returning_user: isReturning,
      has_existing_scores: isReturning,
    });
    setStep("assessment");
  };

  const handleResumeDraft = () => {
    if (!availableDraft) return;
    setLifeAreas(availableDraft.lifeAreas.map((area) => ({ ...area })));
    setReviewedAreaIndices(new Set(availableDraft.reviewedAreaIndices));
    setStep(availableDraft.step);
    setIsDirty(true);
    setAvailableDraft(null);
    const resumedAt = new Date(availableDraft.updatedAt);
    setLastSavedAt(Number.isNaN(resumedAt.getTime()) ? null : resumedAt);
  };

  const handleRestartDraft = () => {
    clearOnboardingDraft();
    cancelPendingDraftSave();
    setAvailableDraft(null);
    setStep("welcome");
    setLifeAreas(createDefaultOnboardingLifeAreas());
    setReviewedAreaIndices(new Set());
    setIsDirty(false);
    setLastSavedAt(null);
    setAutoSaveStatus("saved");
  };

  const handleDefer = () => {
    if (reviewedAreaIndices.size > 0) {
      updateWheelOfLife(lifeAreas);
      clearOnboardingDraft();
      cancelPendingDraftSave();
      setAvailableDraft(null);
      setLastSavedAt(null);
      setAutoSaveStatus("saved");
      setIsDirty(false);
      toast.success("Đã lưu phần bạn đã chỉnh. Bạn có thể quay lại rà đủ 8 mảng bất kỳ lúc nào.");
    } else {
      toast.info("Chưa có điểm nào được chỉnh. Dữ liệu chưa lưu.");
    }
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("onboarding-deferred", "1");
    }
    navigate("/");
  };

  const handleExit = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("onboarding-deferred", "1");
    }
    navigate("/");
  };

  const draftSaveStatus = useSaveStatus({
    saving: autoSaveStatus === "saving",
    lastSavedAt,
  });
  const savedLabel = step === "assessment" ? (draftSaveStatus === "saving" ? "Đang lưu..." : "Đã lưu") : null;

  const radarItems = lifeAreas.map((area) => ({
    key: area.name,
    label: getLifeAreaLabel(area.name),
    score: isReturning || reviewedAreaIndices.size > 0 ? area.score : Math.max(5, area.score),
  }));

  const draftBanner = availableDraft ? (
    <InlineStatusMessage tone="info" prefix="Bản nháp cũ của bạn:">
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] font-medium leading-relaxed">
          Bạn có một bản nháp Cân bằng cuộc sống chưa hoàn tất.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" size="sm" onClick={handleResumeDraft}>
            Tiếp tục bản nháp
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleRestartDraft}>
            Làm lại từ đầu
          </Button>
        </div>
      </div>
    </InlineStatusMessage>
  ) : null;

  if (step === "welcome") {
    return (
      <GuidedFlowShell step={1} wide savedLabel={null} onExit={handleExit}>
        <div ref={flowTopRef} tabIndex={-1} className="flex flex-1 flex-col gap-6 focus:outline-none">
          <ScreenGuide {...SCREEN_GUIDES.onboarding} autoOpen />

          {showBreathing ? (
            <div className="rounded-card border border-app-line bg-app-surface p-6">
              <ZenBreathingGate onComplete={handleStartAssessment} />
            </div>
          ) : (
            <>
              {isReturning ? (
                <div className="flex items-start gap-3 rounded-card bg-app-accent-soft px-4 py-3 text-[14px] leading-relaxed text-app-ink">
                  <p>
                    <strong className="font-semibold text-app-accent">Cập nhật điểm hiện tại.</strong> Điểm cũ đã được
                    tải sẵn, bạn chỉ điều chỉnh phần thay đổi, không tạo lại từ đầu.
                  </p>
                </div>
              ) : null}

              {draftBanner}

              <div className="my-auto grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
                {/* Left welcome copy + CTAs */}
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <MamArtwork width={68} className="shrink-0" />
                    <MamSpeechBubble message="Cứ chấm theo cảm nhận đầu tiên nhé." />
                  </div>

                  <div className="space-y-2.5">
                    <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[40px]">
                      Cuộc sống của bạn đang cân bằng ở đâu?
                    </h1>
                    <p className="text-[16px] leading-relaxed text-app-ink-muted">
                      Chấm 8 mảng từ 1 đến 10. Không có điểm đúng hay sai, cứ chọn con số đến đầu tiên.
                    </p>
                  </div>

                  <p className="text-[15px] text-app-ink-muted">
                    Khoảng 3 phút. Câu trả lời được lưu ngay trên thiết bị này.
                  </p>

                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button type="button" size="lg" onClick={handleStartAssessment}>
                      Bắt đầu chấm điểm
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => setShowBreathing(true)}
                      className="bg-app-surface"
                    >
                      <Wind className="size-[18px]" aria-hidden="true" />
                      Tập thở thư giãn
                    </Button>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={handleDefer}
                      className="inline-flex min-h-10 items-center text-[15px] font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    >
                      Để sau
                    </button>
                  </div>
                </div>

                {/* Right radar preview */}
                <div className="flex justify-center">
                  <LifeWheelRadar items={radarItems} desktopSize={430} mobileSize={316} />
                </div>
              </div>
            </>
          )}
        </div>
      </GuidedFlowShell>
    );
  }

  return (
    <GuidedFlowShell
      step={1}
      savedLabel={savedLabel}
      onExit={handleExit}
      footer={
        <>
          <div className="flex items-center gap-4">
            <span data-testid="onboarding-assessment-summary" className="text-[14px] font-medium text-app-ink-muted">
              <span className="sm:hidden">{reviewedAreaCount}/8</span>
              <span className="hidden sm:inline">Đã chấm {reviewedAreaCount} trên 8</span>
            </span>
            <button
              type="button"
              onClick={handleDefer}
              className="text-[14px] font-semibold text-app-ink-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            >
              Để sau
            </button>
          </div>
          <Button
            id="btn-complete-onboarding"
            type="button"
            size="lg"
            onClick={canCompleteAssessment ? handleComplete : handleDeferAssessment}
          >
            Xem kết quả
          </Button>
        </>
      }
    >
      <div ref={flowTopRef} tabIndex={-1} className="flex flex-col gap-6 focus:outline-none">
        <ScreenGuide {...SCREEN_GUIDES.onboarding} autoOpen />
        {draftBanner}

        <header className="space-y-1.5">
          <h1 className="font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
            Chấm điểm 8 mảng
          </h1>
          <p className="text-[16px] text-app-ink-muted">1 là đang rất tệ, 10 là đúng như bạn muốn.</p>
          {remainingAreaCount > 0 ? (
            <p
              role="status"
              className="inline-flex items-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft px-3.5 py-2 text-[13.5px] font-medium text-app-ink-soft"
            >
              Còn {remainingAreaCount} mảng chưa chấm, tạm tính 5 điểm nếu bạn xem kết quả ngay.
            </p>
          ) : null}
        </header>

        {/* Grouped 8-area 1..10 bar selector (matches mockup 13) */}
        <div
          data-onboarding-area-grid
          className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface"
        >
          {lifeAreas.map((area, index) => {
            const AreaIcon = getCalmLifeAreaIcon(area.name);
            const areaLabel = getLifeAreaLabel(area.name);
            const isReviewed = reviewedAreaIndices.has(index);

            return (
              <div
                key={area.name}
                data-reviewed={isReviewed ? "true" : "false"}
                className={`space-y-2.5 px-4 py-3.5 sm:px-5 sm:py-4 ${isReviewed ? "" : "bg-app-bg-subtle/45"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5 text-app-ink">
                    <AreaIcon
                      className={`size-5 shrink-0 ${isReviewed ? "text-app-accent" : "text-app-ink-muted"}`}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    <span className="text-[15px] font-semibold">{areaLabel}</span>
                    {!isReviewed ? (
                      <span className="rounded-full border border-dashed border-app-line-strong bg-app-surface px-2 py-0.5 text-[11px] font-medium text-app-ink-muted">
                        Chưa chấm
                      </span>
                    ) : null}
                  </div>
                  <span
                    className={`font-serif text-[20px] font-bold tabular-nums ${
                      isReviewed ? "text-app-ink" : "text-app-ink-muted"
                    }`}
                  >
                    {isReviewed ? area.score : `${area.score}*`}
                  </span>
                </div>

                {/* Accessible synced range input for keyboard/AT & tests */}
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={area.score}
                  onChange={(event) => handleScoreChangeWrapped(index, [Number.parseInt(event.target.value, 10)])}
                  aria-label={`Điểm ${areaLabel}`}
                  className="sr-only"
                />

                {/* 10 clickable visual score blocks */}
                <fieldset className="flex gap-1 sm:gap-1.5">
                  <legend className="sr-only">{`Chọn điểm cho ${areaLabel}`}</legend>
                  {SCORE_STEPS.map((scoreVal) => {
                    const isFilled = isReviewed && scoreVal <= area.score;
                    const isTentativeDefault = !isReviewed && scoreVal === area.score;
                    const isSelected = isReviewed && scoreVal === area.score;
                    return (
                      <button
                        key={`${area.name}-${scoreVal}`}
                        type="button"
                        onClick={() => handleScoreChangeWrapped(index, [scoreVal])}
                        aria-label={`Chấm ${scoreVal} điểm cho ${areaLabel}`}
                        aria-pressed={isSelected}
                        className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-[6px] text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent focus-visible:ring-offset-1 sm:h-8 ${
                          isFilled
                            ? "bg-app-accent text-[var(--app-ink-on-accent)]"
                            : isTentativeDefault
                              ? "border border-dashed border-app-accent/60 bg-app-surface text-app-ink-soft hover:bg-app-line"
                              : "bg-app-accent-soft text-app-ink-muted hover:bg-app-line"
                        }`}
                      >
                        {scoreVal}
                      </button>
                    );
                  })}
                </fieldset>
              </div>
            );
          })}
        </div>
      </div>
    </GuidedFlowShell>
  );
}
