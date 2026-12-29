import {
  ArrowLeft,
  Briefcase,
  Compass,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  Lightbulb,
  type LucideIcon,
  Sprout,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { GuidedFlowLockedGate, GuidedFlowShell } from "../components/shared/GuidedFlowShell";
import { LifeWheelRadar } from "../components/shared/LifeWheelRadar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Button } from "../components/ui/button";
import { FormSkeleton } from "../components/ui/skeleton";
import { cn } from "../components/ui/utils";
import { useScrollToTopOnChange } from "../hooks/useScrollToTopOnChange";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { trackAnalyticsEvent } from "../utils/analytics";
import { hasRealLifeBalance } from "../utils/core-flow-guard";
import { APP_STORAGE_KEYS, getLifeAreaLabel } from "../utils/storage";
import {
  clearUserIntent,
  getUserIntentId,
  getUserIntentOptions,
  setUserIntent,
  type UserIntentId,
} from "../utils/user-intent";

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

function getAreaIcon(areaName: string): LucideIcon {
  return AREA_ICONS[areaName] ?? Compass;
}

function getPendingSmartGoalStatement(): string {
  const rawDraft = localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal);
  if (!rawDraft) return "";

  try {
    const parsedDraft = JSON.parse(rawDraft) as {
      specific?: string | { goal_statement?: unknown };
    };
    if (typeof parsedDraft.specific === "string") return parsedDraft.specific.trim();
    if (parsedDraft.specific && typeof parsedDraft.specific.goal_statement === "string") {
      return parsedDraft.specific.goal_statement.trim();
    }
  } catch {
    return "";
  }

  return "";
}

export function LifeInsight() {
  const navigate = useNavigate();
  const { userData } = useSyncedUserData();
  const lifeAreas = userData?.currentWheelOfLife ?? [];
  const hasLifeBalance = hasRealLifeBalance(userData);
  const [selectedAreaName, setSelectedAreaName] = useState<string | null>(null);
  const [selectedIntent, setSelectedIntent] = useState<UserIntentId | null>(null);
  const [pendingFocusAreaName, setPendingFocusAreaName] = useState<string | null>(null);
  const pageTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedIntent(getUserIntentId());
  }, []);

  useScrollToTopOnChange(0, {
    targetRef: pageTopRef,
    focusRef: pageTopRef,
    skipInitial: false,
  });

  const handleIntentToggle = (intent: UserIntentId) => {
    if (selectedIntent === intent) {
      setSelectedIntent(null);
      clearUserIntent();
      trackAnalyticsEvent("user_intent_cleared", { source: "life_balance" });
      return;
    }
    setSelectedIntent(intent);
    setUserIntent(intent);
    trackAnalyticsEvent("user_intent_selected", {
      source: "life_balance",
      intent_id: intent,
    });
  };

  const intentOptions = getUserIntentOptions();

  const lowestArea = useMemo(() => {
    if (lifeAreas.length === 0) return null;
    return [...lifeAreas].sort((a, b) => a.score - b.score)[0];
  }, [lifeAreas]);

  const strongestArea = useMemo(() => {
    if (lifeAreas.length === 0) return null;
    return [...lifeAreas].sort((a, b) => b.score - a.score)[0];
  }, [lifeAreas]);

  const focusArea = useMemo(() => {
    if (!lowestArea) return null;
    if (!selectedAreaName) return lowestArea;
    return lifeAreas.find((a) => a.name === selectedAreaName) ?? lowestArea;
  }, [lowestArea, selectedAreaName, lifeAreas]);

  const radarItems = useMemo(
    () =>
      lifeAreas.map((area) => ({
        key: area.name,
        label: getLifeAreaLabel(area.name),
        score: area.score,
      })),
    [lifeAreas],
  );

  if (!userData) {
    return (
      <GuidedFlowShell step={2} wide onExit={() => navigate("/")}>
        <FormSkeleton aria-label="Đang tải dữ liệu trọng tâm" />
      </GuidedFlowShell>
    );
  }

  if (!hasLifeBalance || !lowestArea || !strongestArea || !focusArea) {
    return (
      <GuidedFlowLockedGate
        step={2}
        title="Chấm điểm 8 mảng trước đã"
        description="Trọng tâm được gợi ý từ điểm của bạn. Việc này mất khoảng 3 phút."
        primaryLabel="Bắt đầu chấm điểm"
        onPrimaryAction={() => navigate("/onboarding")}
        onSecondaryAction={() => navigate("/")}
      />
    );
  }

  const continueToGoalSetup = (areaName: string) => {
    localStorage.setItem(APP_STORAGE_KEYS.selectedFocusArea, areaName);
    navigate("/smart-goal-setup");
  };

  const handleStartGoalSetup = () => {
    const currentDraftFocusArea = localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea);
    const existingDraftStatement = getPendingSmartGoalStatement();
    const isChangingFocusArea = Boolean(currentDraftFocusArea && currentDraftFocusArea !== focusArea.name);

    if (existingDraftStatement.length > 0 && isChangingFocusArea) {
      setPendingFocusAreaName(focusArea.name);
      return;
    }

    continueToGoalSetup(focusArea.name);
  };

  const handleConfirmDraftClear = () => {
    const nextFocusAreaName = pendingFocusAreaName ?? focusArea.name;
    localStorage.removeItem(APP_STORAGE_KEYS.pendingSmartGoal);
    setPendingFocusAreaName(null);
    continueToGoalSetup(nextFocusAreaName);
  };

  const isCustomSelection = focusArea.name !== lowestArea.name;
  const focusAreaLabel = getLifeAreaLabel(focusArea.name);
  const lowestAreaLabel = getLifeAreaLabel(lowestArea.name);

  return (
    <GuidedFlowShell
      step={2}
      wide
      savedLabel="Đã lưu"
      onExit={() => navigate("/")}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/onboarding")}
            className="h-11 bg-app-surface px-3 sm:px-4"
            aria-label="Quay lại"
          >
            <ArrowLeft className="size-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Quay lại</span>
          </Button>
          <Button type="button" size="lg" onClick={handleStartGoalSetup}>
            Viết mục tiêu {focusAreaLabel}
          </Button>
        </>
      }
    >
      <div ref={pageTopRef} tabIndex={-1} className="focus:outline-none">
        <AlertDialog
          open={pendingFocusAreaName !== null}
          onOpenChange={(open) => !open && setPendingFocusAreaName(null)}
        >
          <AlertDialogContent className="rounded-card border border-app-line bg-app-surface shadow-app-lg">
            <AlertDialogHeader>
              <AlertDialogTitle className="font-serif text-app-ink">Bạn có bản nháp mục tiêu chưa lưu</AlertDialogTitle>
              <AlertDialogDescription className="text-[14px] text-app-ink-soft">
                Bạn đang có một mục tiêu đang viết dở ở mảng cũ. Nếu chuyển sang mảng mới này, bản nháp đó sẽ được dọn
                dẹp để nhường chỗ cho hành trình tiếp theo. Bạn vẫn muốn tiếp tục chứ?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <Button
                type="button"
                variant="ghost"
                className="sm:mr-auto"
                onClick={() => setPendingFocusAreaName(null)}
              >
                Huỷ
              </Button>
              <AlertDialogCancel>Giữ bản nháp</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmDraftClear}
                className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              >
                Xoá bản nháp và đổi mảng
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          {/* Left column: title, 2x4 area selector, intent chips */}
          <div className="space-y-6">
            <header className="space-y-1.5">
              <h1 className="font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
                Chọn một mảng cho 12 tuần tới
              </h1>
              <p className="text-[16px] leading-relaxed text-app-ink-muted">
                Tập trung vào một mảng giúp bạn đi xa hơn là chia đều cho tám.
              </p>
            </header>

            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="sr-only">Chọn mảng trọng tâm</legend>
              {lifeAreas.map((area) => {
                const AreaIcon = getAreaIcon(area.name);
                const label = getLifeAreaLabel(area.name);
                const isSelected = focusArea.name === area.name;
                const isLowest = area.name === lowestArea.name;

                return (
                  <button
                    key={area.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedAreaName(area.name)}
                    className={cn(
                      "flex min-h-[70px] cursor-pointer items-center gap-3 rounded-card border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:px-4",
                      isSelected
                        ? "border-2 border-app-accent bg-app-accent-soft/55"
                        : "border-app-line bg-app-surface hover:border-app-line-strong",
                    )}
                  >
                    <AreaIcon
                      className={`size-[22px] shrink-0 ${isSelected ? "text-app-accent" : "text-app-ink-muted"}`}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-semibold leading-snug text-app-ink sm:text-[15px]">{label}</p>
                      <p className="mt-0.5 text-[12px] text-app-ink-muted sm:text-[13px]">
                        {area.score} trên 10{isLowest ? ", thấp nhất" : ""}
                      </p>
                    </div>
                  </button>
                );
              })}
            </fieldset>

            <section className="space-y-3" aria-label="Bạn muốn làm gì với mảng này?">
              <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
                Bạn muốn làm gì với mảng này?
              </h2>
              <div className="flex flex-wrap gap-2">
                {intentOptions.map((option) => {
                  const isSelected = selectedIntent === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleIntentToggle(option.id)}
                      className={cn(
                        "inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 py-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                        isSelected
                          ? "border-app-accent bg-app-accent font-semibold text-[var(--app-ink-on-accent)]"
                          : "border-app-line bg-app-surface text-app-ink hover:border-app-line-strong",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right column: Radar card + soft insight note */}
          <aside className="space-y-4">
            <div className="rounded-card border border-app-line bg-app-surface p-4 sm:p-5">
              <LifeWheelRadar
                items={radarItems}
                desktopSize={330}
                mobileSize={312}
                highlightedKey={focusArea.name}
              />
            </div>

            <div className="flex items-start gap-3 rounded-card bg-app-accent-soft px-4 py-3.5 text-[14px] leading-relaxed text-app-ink">
              <Lightbulb className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
              <p>
                <strong className="font-semibold">{lowestAreaLabel} đang thấp nhất.</strong>{" "}
                {isCustomSelection
                  ? `Bạn vẫn có thể chọn ${focusAreaLabel}, nhớ giữ ít nhất nửa ngày nghỉ mỗi tuần.`
                  : `Điểm hiện tại là ${lowestArea.score} trên 10. Tập trung vào mảng này sẽ giúp toàn bộ nhịp sống ổn định hơn.`}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </GuidedFlowShell>
  );
}
