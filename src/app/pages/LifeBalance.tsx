import {
  AlertTriangle,
  Briefcase,
  Compass,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  type LucideIcon,
  Save,
  Sparkles,
  Sprout,
  Target,
  Users,
  Wallet,
} from "lucide-react";
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import type { LifeBalanceHistoryChartPoint } from "../components/LifeBalanceHistoryChart";
import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
import { LifeWheelRadar } from "../components/shared/LifeWheelRadar";
import { MamArtwork } from "../components/shared/MascotArtwork";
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
import { Slider } from "../components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { cn } from "../components/ui/utils";
import { useDirtyFormGuard } from "../hooks/useDirtyFormGuard";
import { useScrollToTopOnChange } from "../hooks/useScrollToTopOnChange";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { trackAnalyticsEvent } from "../utils/analytics";
import { loadWithChunkReload } from "../utils/chunkLoad";
import { getFocusInsight } from "../utils/life-balance-insight";
import { getSmartGoalStarter } from "../utils/smart-goal-starters";
import { APP_STORAGE_KEYS, getLifeAreaLabel, type LifeArea, updateWheelOfLife } from "../utils/storage";

const LifeBalanceHistoryChart = lazy(() =>
  loadWithChunkReload(async () => ({
    default: (await import("../components/LifeBalanceHistoryChart")).LifeBalanceHistoryChart,
  })),
);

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

const LIFE_AREA_DETAILS: Record<string, string> = {
  Career: "Việc học, công việc, hướng đi nghề nghiệp và cảm giác tiến triển.",
  Finance: "Thu nhập, chi tiêu, tiết kiệm và mức an tâm với tiền bạc.",
  Health: "Năng lượng, giấc ngủ, vận động và cách bạn chăm cơ thể.",
  Education: "Việc học thêm, kỹ năng mới và khả năng duy trì nhịp phát triển.",
  Relationships: "Bạn bè, người yêu, cộng đồng và chất lượng kết nối gần đây.",
  Family: "Sự hiện diện, hỗ trợ và cảm giác bình yên trong gia đình.",
  "Personal Growth": "Tự hiểu mình, thói quen cá nhân và khả năng giữ lời với bản thân.",
  Leisure: "Nghỉ ngơi, vui chơi, sở thích và khoảng trống để hồi phục.",
};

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

function createLifeBalanceSnapshot(lifeAreas: LifeArea[]) {
  return JSON.stringify(lifeAreas.map(({ name, score }) => ({ name, score })));
}

export function LifeBalance() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userData, reloadUserData } = useSyncedUserData();
  const [lifeAreas, setLifeAreas] = useState<LifeArea[]>([]);
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const lifeBalanceStartedRef = useRef(false);
  const pageTopRef = useRef<HTMLDivElement | null>(null);
  const currentSnapshot = useMemo(() => createLifeBalanceSnapshot(lifeAreas), [lifeAreas]);
  const hasChanges = lifeAreas.length > 0 && lastSavedSnapshot !== null && currentSnapshot !== lastSavedSnapshot;
  const debouncedSaveRef = useRef<FlushableDebouncedSave<LifeArea[]> | null>(null);
  const [isCheckInMode, setIsCheckInMode] = useState(false);
  const [initialScores, setInitialScores] = useState<Record<string, number>>({});
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"current" | "focus" | "history">(() => {
    if (tabParam === "focus" || tabParam === "history") {
      return tabParam;
    }
    return "current";
  });
  const [selectedFocusAreaName, setSelectedFocusAreaName] = useState<string | null>(null);

  useScrollToTopOnChange(0, {
    targetRef: pageTopRef,
    focusRef: pageTopRef,
    skipInitial: false,
  });

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => hasChanges && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!userData || hasChanges) return;

    const nextLifeAreas = userData.currentWheelOfLife.map((area) => ({ ...area }));
    setLifeAreas(nextLifeAreas);
    setLastSavedSnapshot(createLifeBalanceSnapshot(nextLifeAreas));
  }, [hasChanges, userData]);

  useEffect(() => {
    if (!userData?.onboardingCompleted || lifeBalanceStartedRef.current) return;

    const hasExistingScores = userData.currentWheelOfLife.some((area) => area.score > 0);
    lifeBalanceStartedRef.current = true;
    trackAnalyticsEvent("life_balance_started", {
      source: "life_balance",
      returning_user: hasExistingScores,
      has_existing_scores: hasExistingScores,
    });
  }, [userData]);

  const radarItems = useMemo(
    () =>
      lifeAreas.map((area) => ({
        key: area.name,
        label: getLifeAreaLabel(area.name),
        score: area.score,
      })),
    [lifeAreas],
  );

  const averageScore = useMemo(() => {
    if (lifeAreas.length === 0) return 0;
    return lifeAreas.reduce((sum, area) => sum + area.score, 0) / lifeAreas.length;
  }, [lifeAreas]);

  const strongestArea = useMemo(() => {
    if (lifeAreas.length === 0) return null;
    return [...lifeAreas].sort((a, b) => b.score - a.score)[0];
  }, [lifeAreas]);

  const weakestArea = useMemo(() => {
    if (lifeAreas.length === 0) return null;
    return [...lifeAreas].sort((a, b) => a.score - b.score)[0];
  }, [lifeAreas]);

  const focusArea = useMemo(() => {
    if (lifeAreas.length === 0) return null;
    if (selectedFocusAreaName) {
      return lifeAreas.find((a) => a.name === selectedFocusAreaName) ?? weakestArea;
    }
    return weakestArea;
  }, [lifeAreas, selectedFocusAreaName, weakestArea]);

  const focusSmartGoalStarter = useMemo(() => (focusArea ? getSmartGoalStarter(focusArea.name) : null), [focusArea]);

  const changedAreaCount = useMemo(() => {
    if (!isCheckInMode) return 0;
    return lifeAreas.filter((area) => area.score !== (initialScores[area.name] ?? area.score)).length;
  }, [isCheckInMode, lifeAreas, initialScores]);

  useEffect(() => {
    const nextTab = tabParam === "focus" || tabParam === "history" ? tabParam : "current";
    setActiveTab((current) => (current === nextTab ? current : nextTab));
  }, [tabParam]);

  const historicalData = useMemo<LifeBalanceHistoryChartPoint[]>(() => {
    if (!userData) return [];
    return userData.wheelOfLifeHistory.slice(-6).map((record) => {
      const dateObj = new Date(record.date);
      const day = String(dateObj.getDate()).padStart(2, "0");
      const month = String(dateObj.getMonth() + 1).padStart(2, "0");
      const year = dateObj.getFullYear();
      const dataPoint: LifeBalanceHistoryChartPoint = {
        date: `${day}/${month}/${year}`,
      };

      record.areas.forEach((area) => {
        dataPoint[getLifeAreaLabel(area.name)] = area.score;
      });

      return dataPoint;
    });
  }, [userData]);

  const formattedLastDate = useMemo(() => {
    const lastHistoryRecord =
      userData?.wheelOfLifeHistory && userData.wheelOfLifeHistory.length > 0
        ? userData.wheelOfLifeHistory[userData.wheelOfLifeHistory.length - 1]
        : null;
    const dateToFormat = lastSavedAt || (lastHistoryRecord ? new Date(lastHistoryRecord.date) : null);
    if (!dateToFormat) return null;
    const day = String(dateToFormat.getDate()).padStart(2, "0");
    const month = String(dateToFormat.getMonth() + 1).padStart(2, "0");
    const year = dateToFormat.getFullYear();
    return `${day}/${month}/${year}`;
  }, [lastSavedAt, userData?.wheelOfLifeHistory]);

  const hasLifeBalanceData = Boolean(userData?.onboardingCompleted);

  const trackCompletion = () => {
    if (!strongestArea || !weakestArea) return;

    trackAnalyticsEvent("life_balance_completed", {
      source: "life_balance",
      area_count: lifeAreas.length,
      average_score: Number(averageScore.toFixed(1)),
      weakest_area: getLifeAreaLabel(weakestArea.name),
      strongest_area: getLifeAreaLabel(strongestArea.name),
    });
  };

  const saveLifeBalanceAreas = useCallback(
    (areasToSave: LifeArea[]) => {
      if (areasToSave.length === 0) return;

      updateWheelOfLife(areasToSave);
      setLastSavedSnapshot(createLifeBalanceSnapshot(areasToSave));
      setLastSavedAt(new Date());
      reloadUserData();
    },
    [reloadUserData],
  );

  if (!debouncedSaveRef.current) {
    debouncedSaveRef.current = createFlushableDebouncedSave(saveLifeBalanceAreas, 600);
  }

  useEffect(() => {
    if (!hasChanges) return;
    debouncedSaveRef.current?.schedule(lifeAreas.map((area) => ({ ...area })));
  }, [hasChanges, lifeAreas]);

  useDirtyFormGuard(hasChanges, () => debouncedSaveRef.current?.flush());

  const saveLifeBalance = () => {
    debouncedSaveRef.current?.cancel();
    saveLifeBalanceAreas(lifeAreas);
    trackCompletion();
  };

  const handleScoreChange = useCallback((index: number, value: number[]) => {
    setLifeAreas((prevAreas) => {
      const updated = [...prevAreas];
      updated[index] = { ...updated[index], score: value[0] };
      return updated;
    });
  }, []);

  const handleSave = () => {
    saveLifeBalance();
    toast.success("Đã cập nhật Cân bằng cuộc sống", {
      description: "Điểm mới đã được lưu vào bảng cân bằng của bạn.",
    });
  };

  const handleStartCheckIn = () => {
    const scores: Record<string, number> = {};
    lifeAreas.forEach((area) => {
      scores[area.name] = area.score;
    });
    setInitialScores(scores);
    setIsCheckInMode(true);
    if (activeTab !== "current") {
      handleTabChange("current");
    }
  };

  const handleCancelCheckIn = () => {
    const restored = lifeAreas.map((area) => ({
      ...area,
      score: initialScores[area.name] ?? area.score,
    }));
    setLifeAreas(restored);
    setIsCheckInMode(false);
  };

  const handleFinishCheckIn = () => {
    handleSave();
    setIsCheckInMode(false);
    handleTabChange("focus");
  };

  const handleTabChange = useCallback(
    (value: string) => {
      const nextTab = value === "focus" || value === "history" ? value : "current";
      setActiveTab(nextTab);

      const nextParams = new URLSearchParams(searchParams);
      if (nextTab === "current") {
        nextParams.delete("tab");
      } else {
        nextParams.set("tab", nextTab);
      }

      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleContinueToGoalSetup = () => {
    if (!focusArea) return;
    localStorage.setItem(APP_STORAGE_KEYS.selectedFocusArea, focusArea.name);
    navigate("/smart-goal-setup");
  };

  if (!userData || !hasLifeBalanceData) {
    return (
      <div ref={pageTopRef} className="mx-auto w-full max-w-[1192px] space-y-6 px-5 py-6 lg:px-12 lg:py-8">
        <ScreenGuide {...SCREEN_GUIDES.lifeBalance} autoOpen />
        <header>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
            Cân bằng cuộc sống
          </h1>
        </header>

        <section className="flex flex-col items-start gap-5 rounded-card border border-app-line bg-app-surface p-7 sm:p-12">
          <MamArtwork width={88} className="shrink-0" />
          <div className="space-y-1.5">
            <h2 className="font-serif text-[22px] font-bold tracking-[-0.02em] text-app-ink sm:text-[26px]">
              Bạn chưa chấm điểm lần nào
            </h2>
            <p className="max-w-[480px] text-[15px] leading-relaxed text-app-ink-muted">
              Chấm 8 mảng từ 1 đến 10. Kết quả giúp bạn chọn một trọng tâm cho 12 tuần tới.
            </p>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex h-12 items-center justify-center rounded-[var(--app-radius-control)] bg-app-accent px-6 text-[15px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            Bắt đầu chấm điểm
          </Link>
        </section>
      </div>
    );
  }

  if (!strongestArea || !weakestArea) return null;
  const historyCount = userData.wheelOfLifeHistory.length;
  const WeakestIcon = getAreaIcon(weakestArea.name);
  const weakestLabel = getLifeAreaLabel(weakestArea.name);
  const weakestInsight = getFocusInsight(weakestArea, lifeAreas, weakestLabel);

  return (
    <div ref={pageTopRef} className="mx-auto w-full max-w-[1192px] space-y-6 px-5 py-6 pb-12 lg:px-12 lg:py-8">
      <ScreenGuide {...SCREEN_GUIDES.lifeBalance} autoOpen />

      <AlertDialog open={blocker.state === "blocked"}>
        <AlertDialogContent className="rounded-card border border-app-line bg-app-surface shadow-app-lg">
          <AlertDialogHeader>
            <div className="flex size-12 items-center justify-center rounded-full bg-app-status-warning/15 text-app-status-warning">
              <AlertTriangle className="size-6" />
            </div>
            <AlertDialogTitle className="font-serif text-app-ink">Bạn có thay đổi chưa lưu</AlertDialogTitle>
            <AlertDialogDescription className="text-[14px] text-app-ink-soft">
              Nếu rời khỏi trang này, hệ thống sẽ lưu điểm vừa chỉnh trước khi đóng trang.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2.5 sm:flex-col sm:items-stretch">
            <AlertDialogAction
              onClick={() => {
                saveLifeBalance();
                toast.success("Đã lưu trước khi rời trang.");
                blocker.proceed?.();
              }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-4 py-2 text-[14px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
            >
              <Save className="size-4" aria-hidden="true" />
              Lưu rồi rời trang
            </AlertDialogAction>
            <button
              type="button"
              onClick={() => blocker.proceed?.()}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-medium text-app-ink hover:bg-app-bg-subtle"
            >
              Rời trang
            </button>
            <AlertDialogCancel
              onClick={() => blocker.reset?.()}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-medium text-app-ink hover:bg-app-bg-subtle"
            >
              Ở lại trang này
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header row (matches mockup 14) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
            Cân bằng cuộc sống
          </h1>
          <p className="text-[15px] text-app-ink-muted">
            {formattedLastDate
              ? `Chấm gần nhất ${formattedLastDate}, đã ghi nhận ${Math.max(1, historyCount)} lần`
              : `Đã ghi nhận ${Math.max(1, historyCount)} lần`}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
          <Link
            to="/onboarding"
            className="inline-flex h-11 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            Chấm lại đủ 8 mảng
          </Link>
          <Button type="button" onClick={handleStartCheckIn} className="h-11 px-5 text-[14px]">
            Check-in nhanh
          </Button>
        </div>
      </header>

      {/* Flat underline tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList
          data-life-balance-tabs-list
          className="flex h-auto w-full justify-start gap-0 rounded-none border-0 border-b border-app-line bg-transparent p-0 sm:gap-7"
        >
          {[
            { value: "current", label: "Hiện tại" },
            { value: "focus", label: "Trọng tâm" },
            { value: "history", label: "Lịch sử", disabled: historicalData.length === 0 },
          ].map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              disabled={tab.disabled}
              className="relative -mb-px flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-none border-0 border-b-[3px] border-transparent bg-transparent px-1 py-2.5 text-[15px] font-semibold text-app-ink-muted shadow-none transition-colors hover:text-app-ink data-[state=active]:border-app-accent data-[state=active]:bg-transparent data-[state=active]:text-app-accent data-[state=active]:shadow-none sm:flex-none sm:px-0.5 sm:text-[16px]"
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Tab: Hiện tại */}
        <TabsContent value="current" className="mt-6">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            {/* Left: Radar card + lowest-area warning note */}
            <div className="min-w-0 space-y-5">
              <section className="rounded-card border border-app-line bg-app-surface p-4 sm:p-6">
                <LifeWheelRadar items={radarItems} desktopSize={460} mobileSize={312} />
              </section>

              <section className="flex flex-col items-start gap-3.5 rounded-card border border-app-status-warning/25 bg-[color:var(--color-warning-bg)] px-4 py-4 text-[color:var(--color-warning-fg)] dark:bg-app-status-warning/15 dark:text-app-ink sm:flex-row sm:items-center sm:px-5">
                <WeakestIcon className="size-5 shrink-0 text-app-status-warning" strokeWidth={1.8} aria-hidden="true" />
                <p className="flex-1 text-[14px] leading-relaxed">
                  <strong className="font-semibold">
                    {weakestLabel} đang thấp nhất, {weakestArea.score} trên 10.
                  </strong>{" "}
                  {weakestInsight.tip}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleTabChange("focus")}
                  className="shrink-0 bg-app-surface text-app-ink"
                >
                  Đặt làm trọng tâm
                </Button>
              </section>
            </div>

            {/* Right: Score list or quick check-in editor */}
            <div className="min-w-0">
              {!isCheckInMode ? (
                <section className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
                      Điểm từng mảng
                    </h2>
                    <span className="text-[14px] font-medium tabular-nums text-app-ink-muted">
                      Trung bình {averageScore.toFixed(1).replace(".", ",")}
                    </span>
                  </div>

                  <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
                    {lifeAreas.map((area) => {
                      const AreaIcon = getAreaIcon(area.name);
                      const label = getLifeAreaLabel(area.name);
                      const isLow = area.score < 6;

                      return (
                        <div key={area.name} className="flex items-center gap-3.5 px-4 py-3 sm:px-5">
                          <AreaIcon
                            className="size-5 shrink-0 text-app-ink-muted"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="text-[15px] font-semibold text-app-ink">{label}</p>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-app-accent-soft">
                              <div
                                className={`h-full rounded-full transition-all duration-200 ${
                                  isLow ? "bg-app-status-warning" : "bg-app-accent"
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, area.score * 10))}%` }}
                              />
                            </div>
                          </div>
                          <span className="w-6 shrink-0 text-right font-serif text-[17px] font-bold tabular-nums text-app-ink">
                            {area.score}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : (
                <section className="space-y-4 rounded-card border border-app-line bg-app-surface p-4 sm:p-5">
                  <header className="flex items-center justify-between border-b border-app-line pb-3">
                    <h2 className="font-serif text-[18px] font-semibold text-app-ink">Check-in nhanh</h2>
                    <span className="text-[13px] font-medium tabular-nums text-app-ink-muted">
                      {changedAreaCount}/{lifeAreas.length} mục đã cập nhật
                    </span>
                  </header>

                  <div className="space-y-3">
                    {lifeAreas.map((area, index) => (
                      <LifeAreaRow
                        key={area.name}
                        area={area}
                        index={index}
                        initialScore={initialScores[area.name] ?? area.score}
                        onScoreChange={handleScoreChange}
                      />
                    ))}
                  </div>

                  <footer className="flex flex-col-reverse gap-2.5 border-t border-app-line pt-4 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={handleCancelCheckIn}>
                      Hủy bỏ
                    </Button>
                    <Button type="button" onClick={handleFinishCheckIn}>
                      <Save className="size-4" aria-hidden="true" />
                      Lưu và xem kết quả
                    </Button>
                  </footer>
                </section>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Tab: Trọng tâm */}
        <TabsContent value="focus" className="mt-6">
          {focusArea && focusSmartGoalStarter ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="space-y-5">
                <section className="space-y-2 rounded-card bg-app-accent-soft px-5 py-4 text-app-ink">
                  <h2 className="flex items-center gap-2 text-[15px] font-semibold text-app-accent">
                    <Target className="size-4 shrink-0" aria-hidden="true" />
                    {focusArea.name === weakestArea.name ? "Đề xuất trọng tâm" : "Trọng tâm bạn chọn"}
                  </h2>
                  <p className="text-[14px] leading-relaxed text-app-ink">
                    {getFocusInsight(focusArea, lifeAreas, getLifeAreaLabel(focusArea.name)).headline}
                  </p>
                  <p className="text-[14px] leading-relaxed text-app-ink-soft">
                    {getFocusInsight(focusArea, lifeAreas, getLifeAreaLabel(focusArea.name)).reason}
                  </p>
                </section>

                <section className="space-y-3">
                  <div>
                    <h2 className="font-serif text-[20px] font-semibold text-app-ink">Hoặc tự chọn mảng khác</h2>
                    <p className="mt-0.5 text-[14px] text-app-ink-muted">Nhấp vào mảng bạn muốn đặt mục tiêu</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {lifeAreas.map((area) => {
                      const isSelected = focusArea.name === area.name;
                      const AreaIcon = getAreaIcon(area.name);
                      return (
                        <button
                          key={area.name}
                          type="button"
                          onClick={() => setSelectedFocusAreaName(area.name === weakestArea.name ? null : area.name)}
                          aria-pressed={isSelected}
                          className={cn(
                            "flex min-h-[64px] items-center gap-3 rounded-card border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                            isSelected
                              ? "border-2 border-app-accent bg-app-accent-soft/60"
                              : "border-app-line bg-app-surface hover:border-app-line-strong",
                          )}
                        >
                          <AreaIcon
                            className={`size-5 shrink-0 ${isSelected ? "text-app-accent" : "text-app-ink-muted"}`}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[15px] font-semibold text-app-ink">{getLifeAreaLabel(area.name)}</p>
                            <p className="text-[13px] text-app-ink-muted">{area.score} trên 10</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <aside className="space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6">
                <div>
                  <p className="text-[13px] font-semibold text-app-accent">Mảng trọng tâm</p>
                  <h2 className="mt-1 font-serif text-[26px] font-bold text-app-ink">
                    {getLifeAreaLabel(focusArea.name)}
                  </h2>
                  <p className="text-[14px] text-app-ink-muted">Điểm hiện tại: {focusArea.score}/10</p>
                </div>

                <div className="space-y-2 rounded-[var(--app-radius-control)] border border-app-line bg-app-bg p-4">
                  <p className="flex items-center gap-1.5 text-[13px] font-semibold text-app-accent">
                    <Sparkles className="size-4" aria-hidden="true" />
                    Gợi ý mục tiêu 12 tuần
                  </p>
                  <p className="text-[14px] leading-relaxed text-app-ink">
                    “{focusSmartGoalStarter.specificGoalStatement}”
                  </p>
                  <p className="text-[13px] text-app-ink-muted">Lý do: {focusSmartGoalStarter.motivationReason}</p>
                </div>

                <Button type="button" size="lg" className="w-full" onClick={handleContinueToGoalSetup}>
                  Tạo mục tiêu SMART
                </Button>

                <div className="text-center">
                  <Link
                    to="/life-insight"
                    className="inline-flex min-h-10 items-center text-[14px] font-semibold text-app-accent hover:underline"
                  >
                    Xem bản đầy đủ trang Chọn trọng tâm
                  </Link>
                </div>
              </aside>
            </div>
          ) : (
            <div className="rounded-card border border-app-line bg-app-surface p-8 text-center">
              <Compass className="mx-auto size-10 text-app-accent" aria-hidden="true" />
              <p className="mt-3 text-[15px] text-app-ink-muted">Chưa có dữ liệu để gợi ý trọng tâm.</p>
            </div>
          )}
        </TabsContent>

        {/* Tab: Lịch sử */}
        <TabsContent value="history" className="mt-6">
          <section className="rounded-card border border-app-line bg-app-surface p-5 sm:p-6">
            <header>
              <h2 className="font-serif text-[20px] font-semibold text-app-ink">Diễn biến 6 đợt gần nhất</h2>
              <p className="mt-0.5 text-[14px] text-app-ink-muted">Mỗi đường là một mảng; trục đứng là điểm 0–10.</p>
            </header>
            <div className="mt-4">
              {historicalData.length > 0 ? (
                <Suspense
                  fallback={
                    <div className="rounded-card border border-dashed border-app-line p-8 text-center text-[14px] text-app-ink-muted">
                      Đang mở biểu đồ lịch sử...
                    </div>
                  }
                >
                  <LifeBalanceHistoryChart data={historicalData} />
                </Suspense>
              ) : (
                <div className="rounded-card border border-dashed border-app-line p-8 text-center">
                  <p className="text-[14px] text-app-ink-muted">Chưa có lịch sử. Hãy lưu thay đổi để xem diễn biến.</p>
                </div>
              )}
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface LifeAreaRowProps {
  area: LifeArea;
  index: number;
  initialScore: number;
  onScoreChange: (index: number, value: number[]) => void;
}

const LifeAreaRow = memo(function LifeAreaRow({
  area,
  index,
  initialScore,
  onScoreChange,
}: LifeAreaRowProps) {
  const AreaIcon = getAreaIcon(area.name);
  const label = getLifeAreaLabel(area.name);
  const isChanged = area.score !== initialScore;

  return (
    <div
      className={cn(
        "space-y-3 rounded-[var(--app-radius-control)] border p-3.5 transition-colors",
        isChanged ? "border-app-accent/40 bg-app-accent-soft/40" : "border-app-line bg-app-bg",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <AreaIcon className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-app-ink">{label}</h3>
            <p className="mt-0.5 text-[12px] leading-snug text-app-ink-muted">{LIFE_AREA_DETAILS[area.name]}</p>
          </div>
        </div>
        <span className="shrink-0 font-serif text-[18px] font-bold tabular-nums text-app-ink">{area.score}/10</span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-app-line bg-app-surface text-[18px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          onClick={() => onScoreChange(index, [Math.max(1, area.score - 1)])}
          aria-label={`Giảm ${label}`}
        >
          −
        </button>

        <div className="grow px-1">
          <Slider
            value={[area.score]}
            onValueChange={(value) => onScoreChange(index, value)}
            min={1}
            max={10}
            step={1}
            className="w-full cursor-pointer"
            aria-label={`Điểm ${label}`}
          />
        </div>

        <button
          type="button"
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-app-line bg-app-surface text-[18px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          onClick={() => onScoreChange(index, [Math.min(10, area.score + 1)])}
          aria-label={`Tăng ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
});
