import type { PersonalCoachContext } from "@shared/personalCoachSchema";
import { Gem, Loader2, WifiOff, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { TwelveWeekPath } from "@/app/components/shared/TwelveWeekVisuals";
import { Button } from "@/app/components/ui/button";
import { buildDashboardDailyExecutionSnapshot } from "@/features/dashboard/helpers/dashboardDailyExecution";
import {
  buildCurrentWeekExecutionSnapshot,
  buildGoalProgressSnapshot,
  buildWeeklyProgressPoints,
  calculateWeeklyStreak,
  type WeeklyProgressPoint,
} from "@/features/dashboard/helpers/dashboardInsights";
import { buildLoginPath } from "@/features/dashboard/helpers/dashboardNavigation";
import {
  getDashboardNextAction,
  resolveDashboardNextStepGuidance,
} from "@/features/dashboard/helpers/dashboardSections";
import { useDashboardPlanLink } from "@/features/dashboard/hooks/useDashboardPlanLink";
import { ActiveGoalsCard } from "@/features/dashboard/v2/ActiveGoalsCard";
import { BalanceCard } from "@/features/dashboard/v2/BalanceCard";
import { DailyFocusCard } from "@/features/dashboard/v2/DailyFocusCard";
import { DailyStoicCard } from "@/features/dashboard/v2/DailyStoicCard";
import { DashboardHero } from "@/features/dashboard/v2/DashboardHero";
import { NewUserSetupView } from "@/features/dashboard/v2/NewUserSetupView";
import { QuoteBlock } from "@/features/dashboard/v2/QuoteBlock";
import { ReflectionPrompt } from "@/features/dashboard/v2/ReflectionPrompt";
import { RescueAlert } from "@/features/dashboard/v2/RescueAlert";
import { WeeklyPulseCard } from "@/features/dashboard/v2/WeeklyPulseCard";
import { PersonalCoachCard } from "@/features/personalCoach/components/PersonalCoachCard";
import { buildPersonalCoachContext } from "@/features/personalCoach/context/buildPersonalCoachContext";
import { usePlan12Week } from "@/features/plan12week/hooks";
import { commitTwelveWeekTaskCompletion } from "@/features/plan12week/persistence/taskCompletionMutation";
import { useAuthContext } from "@/lib/auth/AuthContext";
import type { SpotlightTourStep } from "../components/SpotlightTour";
import { Skeleton } from "../components/ui/skeleton";
import { useSetAssistantPageContext } from "../features/assistant/AssistantPageContextProvider";
import { useBackendProgressOverlay } from "../hooks/useBackendProgressOverlay";
import { usePageTour } from "../hooks/usePageTour";
import { usePlanEntitlements } from "../hooks/usePlanEntitlements";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { useUpgradeDialog } from "../hooks/useUpgradeDialog";
import { trackAnalyticsEvent } from "../utils/analytics";
import type { AppMode } from "../utils/app-mode";
import { isDemoMode } from "../utils/app-mode";
import { CORE_FLOW_STEP_ROUTE, deriveCoreFlowCompletion, isRegisteredRoute } from "../utils/core-flow-navigation";
import {
  type CoreFlowCompletion,
  CORE_FLOW_STEP_ORDER,
  type CoreFlowStepId,
  resolveCoreFlowPosition,
} from "../utils/core-flow-position";
import { resolveModeAwareCopy } from "../utils/demo-copy-guard";
import { FREE_TIER_LIMITS, getFreeTierUsage } from "../utils/feature-entitlements";
import {
  trackRescueActionTaken,
  trackRescueTriggerDismissed,
  trackRescueTriggerFired,
} from "../utils/monetization-analytics";
import {
  formatDateInputValue,
  type Goal,
  getActiveTwelveWeekGoal,
  getLifeAreaLabel,
  getTwelveWeekWeekCompletion,
  type LifeArea,
  type PricingPlanCode,
  sortReflectionsByDateDesc,
  type TwelveWeekSystem,
  type TwelveWeekTaskInstance,
  type UserData,
} from "../utils/storage";
import { dismissRescueTrigger, evaluateRescueTriggers } from "../utils/twelve-week-system-ui";

const DASHBOARD_TOUR_STEPS: SpotlightTourStep[] = [
  {
    id: "hero",
    targetId: "dashboard-next-card",
    title: "Đây là việc quan trọng nhất hôm nay",
    description: "Hoàn thành trực tiếp tại đây để Trang chủ chuyển sang việc tiếp theo trong ngày.",
  },
  {
    id: "plan",
    targetId: "dashboard-plan-card",
    title: "Đây là nhịp thực tế của tuần",
    description: "Khối này cho biết tiến độ tuần, việc đang trễ và thời điểm đánh giá tuần mà không thay thế việc hôm nay.",
  },
];

const FeedbackDialog = lazy(() =>
  import("../components/FeedbackDialog").then((module) => ({
    default: module.FeedbackDialog,
  })),
);

const NewUserGuideBanner = lazy(() =>
  import("../components/NewUserGuide").then((module) => ({
    default: module.NewUserGuideBanner,
  })),
);

const SpotlightTour = lazy(() =>
  import("../components/SpotlightTour").then((module) => ({
    default: module.SpotlightTour,
  })),
);

const TwelveWeekTrendCard = lazy(() =>
  import("@/features/dashboard/v2/TwelveWeekTrendCard").then((module) => ({
    default: module.TwelveWeekTrendCard,
  })),
);

const UpgradePaywallDialog = lazy(() =>
  import("../components/UpgradePaywallDialog").then((module) => ({
    default: module.UpgradePaywallDialog,
  })),
);

const PublicVisitorView = lazy(() =>
  import("@/features/dashboard/v2/PublicVisitorView").then((module) => ({
    default: module.PublicVisitorView,
  })),
);

function PublicVisitorFallback() {
  return (
    <div className="min-h-screen bg-app-bg px-4 py-8 text-app-ink">
      <div className="mx-auto max-w-4xl rounded-card border border-app-line bg-app-surface p-6 shadow-app-sm">
        <p className="text-sm font-semibold text-app-ink">Đang mở Dear Our Future...</p>
      </div>
    </div>
  );
}

const LIFE_BALANCE_ROWS = [
  { label: "Học tập", aliases: ["Education"], fallbackScore: 7 },
  { label: "Sự nghiệp", aliases: ["Career"], fallbackScore: 7 },
  { label: "Sức khỏe", aliases: ["Health"], fallbackScore: 6 },
  { label: "Giải trí", aliases: ["Leisure", "Personal Growth"], fallbackScore: 5 },
] as const;

interface LifeBalanceRow {
  label: string;
  score: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

const SECONDARY_INSIGHTS_OPEN_STORAGE_KEY = "visionboard_dashboard_secondary_insights_open";

function getDashboardDisplayName(user: ReturnType<typeof useAuthContext>["user"]): string {
  const displayName = user?.displayName?.trim();
  if (displayName) {
    const parts = displayName.split(/\s+/);
    return parts.length >= 3 ? parts.slice(-2).join(" ") : displayName;
  }

  const emailName = user?.email?.split("@")[0]?.trim();
  return emailName || "bạn";
}

function formatDashboardDateCaption(date: Date): string {
  const weekday = new Intl.DateTimeFormat("vi-VN", { weekday: "long" }).format(date);
  const capitalizedWeekday = weekday.charAt(0).toLocaleUpperCase("vi-VN") + weekday.slice(1);
  return `${capitalizedWeekday}, ${date.getDate()} tháng ${date.getMonth() + 1}`;
}

function getDaysRemainingInCycle(endDateIso?: string): number {
  if (!endDateIso) return 0;
  const end = new Date(`${endDateIso.slice(0, 10)}T23:59:59`);
  if (Number.isNaN(end.getTime())) return 0;
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
}

function getLifeBalanceRows(areas: LifeArea[]): LifeBalanceRow[] {
  return LIFE_BALANCE_ROWS.map((row) => {
    const matchedArea = areas.find((area) => row.aliases.some((alias) => alias === area.name));
    const score = Math.round(clamp(matchedArea?.score ?? row.fallbackScore, 0, 10));

    return {
      label: row.label,
      score,
    };
  });
}

function getLastSavedLabel(userData: UserData, tasks: TwelveWeekTaskInstance[]): string {
  const timestamps = [
    ...tasks.map((task) => task.lastModifiedAt ?? 0),
    ...tasks.map((task) => (task.completedAt ? Date.parse(task.completedAt) : 0)),
    ...userData.goals.map((goal) => Date.parse(goal.createdAt)),
    ...userData.reflections.map((reflection) => Date.parse(reflection.date)),
  ].filter((value) => Number.isFinite(value) && value > 0);

  if (timestamps.length === 0) return "vừa xong";

  const minutes = Math.max(0, Math.round((Date.now() - Math.max(...timestamps)) / 60000));
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;

  return `${Math.round(hours / 24)} ngày trước`;
}

function buildSystemWeeklyProgressPoints(system: TwelveWeekSystem | null): WeeklyProgressPoint[] {
  if (!system) return [];

  return Array.from({ length: system.totalWeeks }, (_, index) => {
    const weekNumber = index + 1;
    const completion = getTwelveWeekWeekCompletion(system, weekNumber);

    return {
      weekNumber,
      completedTasks: completion.completed,
      totalTasks: completion.total,
      executionScore: completion.percent,
    };
  });
}

function getGoalTarget(goal: Goal): string {
  return goal.twelveWeekSystem ? "/12-week-system" : "/goals";
}

export function Dashboard() {
  const { userData, reloadUserData } = useSyncedUserData();
  const { isTourOpen, setIsTourOpen } = usePageTour("dashboard");

  useSetAssistantPageContext({
    pageType: "dashboard",
    hint: "Đang xem tổng quan mục tiêu và hệ thống 12 tuần",
  });

  if (!userData) {
    return (
      <div className="min-h-screen bg-app-bg text-app-ink">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
          <div className="space-y-6">
            <Skeleton className="h-14 rounded-card bg-app-surface" />
            <Skeleton className="h-56 rounded-card bg-app-surface" />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-48 rounded-card bg-app-surface lg:col-span-2" />
              <Skeleton className="h-48 rounded-card bg-app-surface" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeTwelveWeekGoal = getActiveTwelveWeekGoal(userData.goals);

  return (
    <DashboardContent
      userData={userData}
      activeTwelveWeekGoal={activeTwelveWeekGoal}
      isTourOpen={isTourOpen}
      setIsTourOpen={setIsTourOpen}
      onReload={reloadUserData}
    />
  );
}

function useDashboardDerivedData({
  visibleGoals,
  visibleWheelOfLife,
  visibleReflections,
  visibleVisionBoards,
  visibleActiveTwelveWeekGoal,
  plan,
  hasRealLifeBalance,
  isSignedOut,
  isFreshDemoVisitor,
  coreFlowCompletion,
  onboardingCompleted,
}: {
  visibleGoals: UserData["goals"];
  visibleWheelOfLife: UserData["currentWheelOfLife"];
  visibleReflections: UserData["reflections"];
  visibleVisionBoards: UserData["visionBoards"];
  visibleActiveTwelveWeekGoal: ReturnType<typeof getActiveTwelveWeekGoal>;
  plan: ReturnType<typeof usePlan12Week>["plan"];
  hasRealLifeBalance: boolean;
  isSignedOut: boolean;
  isFreshDemoVisitor: boolean;
  coreFlowCompletion: CoreFlowCompletion;
  onboardingCompleted: boolean;
}) {
  const recentGoals = visibleGoals.slice(0, 3);
  const recentReflections = sortReflectionsByDateDesc(visibleReflections).slice(0, 2);
  const dashboardGoalTitle = visibleActiveTwelveWeekGoal?.title ?? plan?.vision ?? "Mục tiêu hiện tại";
  const goalProgressSnapshot = useMemo(() => buildGoalProgressSnapshot(plan), [plan]);
  const currentWeekExecutionSnapshot = useMemo(() => buildCurrentWeekExecutionSnapshot(plan), [plan]);
  const weeklyProgressPoints = useMemo(() => buildWeeklyProgressPoints(plan), [plan]);
  const weeklyStreak = useMemo(() => calculateWeeklyStreak(weeklyProgressPoints), [weeklyProgressPoints]);
  const averageLifeScore =
    hasRealLifeBalance && visibleWheelOfLife.length > 0
      ? visibleWheelOfLife.reduce((sum, area) => sum + area.score, 0) / visibleWheelOfLife.length
      : 0;
  const journalStreak = useMemo(() => {
    const sorted = [...visibleReflections].sort((a, b) => b.date.localeCompare(a.date));
    if (sorted.length === 0) return 0;

    const dates = [...new Set(sorted.map((reflection) => reflection.date.slice(0, 10)))];
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    if (dates[0] !== todayKey && dates[0] !== yesterdayKey) return 0;

    let streak = 0;
    const check = new Date(dates[0]);
    for (const date of dates) {
      const expected = `${check.getFullYear()}-${String(check.getMonth() + 1).padStart(2, "0")}-${String(check.getDate()).padStart(2, "0")}`;
      if (date !== expected) break;
      streak++;
      check.setDate(check.getDate() - 1);
    }
    return streak;
  }, [visibleReflections]);
  const weakestArea =
    hasRealLifeBalance && visibleWheelOfLife.length > 0
      ? [...visibleWheelOfLife].sort((a, b) => a.score - b.score)[0]
      : null;
  const localActiveSystem = visibleActiveTwelveWeekGoal?.twelveWeekSystem ?? null;
  const {
    effectiveSystem,
    invalidateOverlay: invalidateBackendProgressOverlay,
  } = useBackendProgressOverlay(
    visibleActiveTwelveWeekGoal?.id ?? null,
    localActiveSystem,
  );
  const dailyExecution = useMemo(
    () => (localActiveSystem ? buildDashboardDailyExecutionSnapshot(localActiveSystem) : null),
    [localActiveSystem],
  );
  const activeSystemWeek = dailyExecution?.currentWeek ?? null;
  const activeSystemWeekCompletion = dailyExecution?.weekCompletion ?? null;
  const reviewDueToday = Boolean(dailyExecution?.reviewDueToday);
  const baseDashboardNextAction = getDashboardNextAction({
    hasGoal: visibleGoals.length > 0,
    hasTwelveWeekSystem: Boolean(effectiveSystem),
    reviewDueToday,
    hasOpenTodayTasks: Boolean(dailyExecution?.homePrimaryTask),
    hasReviewedCurrentWeek: Boolean(dailyExecution?.hasReviewedCurrentWeek),
    currentWeek: activeSystemWeek,
    totalWeeks: effectiveSystem?.totalWeeks ?? null,
  });
  // Nối Next_Step_Guidance với vị trí Core_Flow cho các trạng thái TRƯỚC khi có
  // hệ thống 12 tuần (gồm khi Onboarding chưa xong): `resolveCoreFlowPosition`
  // cho biết bước chưa hoàn tất đầu tiên (Req 2.1) và guidance chỉ trỏ tới route
  // đã đăng ký trong `createAppRoutes` (Req 2.6). `currentStepId` chỉ dùng để
  // đọc `firstIncompleteStepId` (suy ra từ completion, độc lập currentStepId).
  //
  // Khi đã có hệ thống 12 tuần, giữ nguyên guidance gốc của
  // `getDashboardNextAction` (review/today/chu kỳ) để không đụng tới ctaTarget
  // mà `reflection_prompt` đang dùng làm reviewHref.
  //
  // Người dùng chưa hoàn tất Onboarding: bước `life_balance` được vào qua trình
  // Onboarding (`/onboarding`) để giữ nguyên phễu hiện có thay vì màn chấm lại
  // độc lập `/life-balance`; sau khi onboarded thì dùng route Core_Flow chuẩn.
  const firstIncompleteStepId = resolveCoreFlowPosition(
    CORE_FLOW_STEP_ORDER[0],
    coreFlowCompletion,
  ).firstIncompleteStepId;
  const dashboardStepRoute: Record<CoreFlowStepId, string> = onboardingCompleted
    ? CORE_FLOW_STEP_ROUTE
    : { ...CORE_FLOW_STEP_ROUTE, life_balance: "/onboarding" };
  const dashboardNextAction = effectiveSystem
    ? baseDashboardNextAction
    : resolveDashboardNextStepGuidance({
        baseAction: baseDashboardNextAction,
        firstIncompleteStepId,
        stepRoute: dashboardStepRoute,
        isRouteRegistered: isRegisteredRoute,
      });
  const dashboardActiveGoals = visibleActiveTwelveWeekGoal ? [visibleActiveTwelveWeekGoal] : recentGoals;
  const dashboardKpiLeadAverage = activeSystemWeekCompletion?.percent ?? currentWeekExecutionSnapshot.executionScore;
  const dashboardKpiCurrentWeek = activeSystemWeek ?? currentWeekExecutionSnapshot.weekNumber ?? null;
  const dashboardKpiTotalWeeks = effectiveSystem?.totalWeeks ?? 12;
  const dashboardKpiStreak = weeklyStreak > 0 ? weeklyStreak : journalStreak;
  const dashboardOpenTaskCount = dailyExecution?.todayRemainingCount ?? 0;
  const hasLocalTwelveWeekSystem = Boolean(localActiveSystem);
  const hasWorkspaceSignals =
    hasRealLifeBalance || visibleGoals.length > 0 || visibleVisionBoards.length > 0 || visibleReflections.length > 0;
  const shouldShowMainDashboardCard =
    !isSignedOut && !isFreshDemoVisitor && (Boolean(effectiveSystem) || hasWorkspaceSignals);
  const shouldShowSetupGuide = !isSignedOut && !isFreshDemoVisitor && !effectiveSystem;
  const shouldShowWorkspaceDetailGrid =
    !isSignedOut && !isFreshDemoVisitor && (Boolean(effectiveSystem) || hasWorkspaceSignals);
  const radarData = hasRealLifeBalance
    ? visibleWheelOfLife.map((area) => ({
        subject: getLifeAreaLabel(area.name),
        value: area.score,
        fullMark: 10,
      }))
    : [];

  return {
    recentGoals,
    recentReflections,
    dashboardGoalTitle,
    goalProgressSnapshot,
    currentWeekExecutionSnapshot,
    weeklyProgressPoints,
    averageLifeScore,
    journalStreak,
    weakestArea,
    localActiveSystem,
    effectiveSystem,
    invalidateBackendProgressOverlay,
    dailyExecution,
    activeSystemWeek,
    activeSystemWeekCompletion,
    reviewDueToday,
    dashboardNextAction,
    dashboardActiveGoals,
    dashboardKpiLeadAverage,
    dashboardKpiCurrentWeek,
    dashboardKpiTotalWeeks,
    dashboardKpiStreak,
    dashboardOpenTaskCount,
    hasLocalTwelveWeekSystem,
    hasWorkspaceSignals,
    shouldShowMainDashboardCard,
    shouldShowSetupGuide,
    shouldShowWorkspaceDetailGrid,
    radarData,
  };
}

function useDashboardAnalytics({
  signedIn,
  demoMode,
  isConfigured,
  hasLocalTwelveWeekSystem,
  visibleActiveTwelveWeekGoal,
  activeSystemWeek,
  effectiveSystem,
  currentPlanCode,
  topTrigger,
}: {
  signedIn: boolean;
  demoMode: boolean;
  isConfigured: boolean;
  hasLocalTwelveWeekSystem: boolean;
  visibleActiveTwelveWeekGoal: Goal | null;
  activeSystemWeek: number | null;
  effectiveSystem: TwelveWeekSystem | null;
  currentPlanCode: PricingPlanCode;
  topTrigger: ReturnType<typeof evaluateRescueTriggers>[number] | null;
}) {
  const landingViewedRef = useRef(false);
  const progressViewedGoalIdRef = useRef<string | null>(null);
  const firedTriggerKindRef = useRef<string | null>(null);

  useEffect(() => {
    if (landingViewedRef.current) return;

    landingViewedRef.current = true;
    trackAnalyticsEvent("landing_viewed", {
      source: "dashboard",
      app_mode: demoMode ? "demo" : "real",
      signed_in: signedIn,
      auth_configured: isConfigured,
      has_local_12_week_system: hasLocalTwelveWeekSystem,
    });
  }, [hasLocalTwelveWeekSystem, demoMode, isConfigured, signedIn]);

  useEffect(() => {
    if (!visibleActiveTwelveWeekGoal || !effectiveSystem || !activeSystemWeek) return;
    if (progressViewedGoalIdRef.current === visibleActiveTwelveWeekGoal.id) return;

    progressViewedGoalIdRef.current = visibleActiveTwelveWeekGoal.id;
    trackAnalyticsEvent(
      "progress_viewed",
      {
        source: "dashboard",
        week_number: activeSystemWeek,
        total_weeks: effectiveSystem.totalWeeks,
        current_plan: currentPlanCode,
      },
      { goalId: visibleActiveTwelveWeekGoal.id },
    );
  }, [currentPlanCode, activeSystemWeek, effectiveSystem, visibleActiveTwelveWeekGoal]);

  useEffect(() => {
    if (!topTrigger) return;
    if (firedTriggerKindRef.current === topTrigger.kind) return;

    firedTriggerKindRef.current = topTrigger.kind;
    trackRescueTriggerFired({
      kind: topTrigger.kind,
      severity: topTrigger.severity,
      currentPlan: currentPlanCode,
    });
  }, [currentPlanCode, topTrigger]);
}

function DashboardContent({
  userData,
  activeTwelveWeekGoal,
  isTourOpen,
  setIsTourOpen,
  onReload,
}: {
  userData: UserData;
  activeTwelveWeekGoal: ReturnType<typeof getActiveTwelveWeekGoal>;
  isTourOpen: boolean;
  setIsTourOpen: (open: boolean) => void;
  onReload: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isConfigured, user } = useAuthContext();
  const [dismissedTrigger, setDismissedTrigger] = useState<string | null>(null);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const completingTaskIdRef = useRef<string | null>(null);
  const releaseCompletionLock = useCallback(() => {
    completingTaskIdRef.current = null;
    setCompletingTaskId(null);
  }, []);
  const { currentPlanCode } = usePlanEntitlements(userData);
  const demoMode = isDemoMode();
  const isSignedOut = !user;
  const shouldRequireAuthForSignedOut = isSignedOut && !demoMode;
  const hasLocalWorkspaceData =
    userData.goals.length > 0 ||
    userData.currentWheelOfLife.some((area) => area.score > 0) ||
    userData.reflections.length > 0 ||
    userData.visionBoards.length > 0;
  const hasSignedOutRealLocalData = !demoMode && isSignedOut && hasLocalWorkspaceData;
  const isFreshDemoVisitor = demoMode && isSignedOut && userData.goals.length === 0;
  const visibleGoals = isSignedOut ? [] : userData.goals;
  const visibleWheelOfLife = isSignedOut ? [] : userData.currentWheelOfLife;
  const visibleReflections = isSignedOut ? [] : userData.reflections;
  const visibleVisionBoards = isSignedOut ? [] : userData.visionBoards;
  const visibleActiveTwelveWeekGoal = isSignedOut ? null : activeTwelveWeekGoal;
  const hasRealLifeBalance =
    !isSignedOut && userData.onboardingCompleted && visibleWheelOfLife.some((area) => area.score > 0);
  const { isUpgradeDialogOpen, setIsUpgradeDialogOpen, upgradeContext, recommendedPlan, openUpgradeDialog } =
    useUpgradeDialog({
      source: "dashboard",
      placement: "dashboard_plan_card",
      currentPlanCode,
      goalId: visibleActiveTwelveWeekGoal?.id,
    });
  const { plan, loading: planLoading, error: planError, actions: planActions } = usePlan12Week();
  const dashboardPlanId = useDashboardPlanLink(visibleActiveTwelveWeekGoal?.id ?? null);
  const loadPlan = planActions.loadPlan;
  const handleRetryPlanLoad = () => {
    if (!dashboardPlanId) return;
    void loadPlan(dashboardPlanId);
  };
  const authDestination = `${location.pathname}${location.search}${location.hash}`;
  const handleAuthNavigate = (mode: "signin" | "signup") => {
    navigate(buildLoginPath(mode, authDestination));
  };
  const handlePublicVisitorStart = () => {
    if (shouldRequireAuthForSignedOut) {
      handleAuthNavigate("signup");
      return;
    }

    trackAnalyticsEvent("demo_started", {
      source: "dashboard",
      app_mode: demoMode ? "demo" : "real",
      signed_in: Boolean(user),
      auth_configured: isConfigured,
      start_destination: "onboarding",
    });
    navigate("/onboarding");
  };

  useEffect(() => {
    if (!dashboardPlanId) return;
    if (plan?.id === dashboardPlanId) return;
    void loadPlan(dashboardPlanId);
  }, [dashboardPlanId, loadPlan, plan?.id]);

  // Completion Core_Flow suy từ dữ liệu người dùng đang hiển thị (chỉ đọc, không
  // đổi Storage_Contract) để nối Next_Step_Guidance với bước chưa hoàn tất.
  const coreFlowCompletion = useMemo(
    () =>
      deriveCoreFlowCompletion({
        ...userData,
        goals: visibleGoals,
        currentWheelOfLife: visibleWheelOfLife,
      }),
    [userData, visibleGoals, visibleWheelOfLife],
  );
  const dashboardData = useDashboardDerivedData({
    visibleGoals,
    visibleWheelOfLife,
    visibleReflections,
    visibleVisionBoards,
    visibleActiveTwelveWeekGoal,
    plan,
    hasRealLifeBalance,
    isSignedOut,
    isFreshDemoVisitor,
    coreFlowCompletion,
    onboardingCompleted: !isSignedOut && userData.onboardingCompleted,
  });
  const personalCoachContext = useMemo(
    () =>
      visibleActiveTwelveWeekGoal && dashboardData.localActiveSystem
        ? buildPersonalCoachContext({
            goal: visibleActiveTwelveWeekGoal,
            system: dashboardData.localActiveSystem,
          })
        : null,
    [dashboardData.localActiveSystem, visibleActiveTwelveWeekGoal],
  );
  useEffect(() => {
    if (!completingTaskId) return;
    const task = dashboardData.localActiveSystem?.taskInstances.find((item) => item.id === completingTaskId);
    if (!task || task.completed) releaseCompletionLock();
  }, [completingTaskId, dashboardData.localActiveSystem, releaseCompletionLock]);

  const handleCompletePrimaryTask = (taskId: string) => {
    if (!visibleActiveTwelveWeekGoal || completingTaskIdRef.current) return;

    completingTaskIdRef.current = taskId;
    setCompletingTaskId(taskId);
    const result = commitTwelveWeekTaskCompletion({
      goalId: visibleActiveTwelveWeekGoal.id,
      taskId,
      completed: true,
    });

    if (result.status === "local_save_failed") {
      releaseCompletionLock();
      toast.error("Không thể cập nhật, vui lòng thử lại");
      return;
    }

    dashboardData.invalidateBackendProgressOverlay();
    onReload();

    if (result.status === "applied") {
      toast.success("Đã chốt việc hôm nay.");
      return;
    }

    if (result.status === "not_found") {
      toast.error("Việc này vừa thay đổi. Trang chính đang cập nhật lại.");
    }
  };
  const dashboardDisplayName = getDashboardDisplayName(user);
  const caption = formatDashboardDateCaption(new Date());
  const signedIn = Boolean(user);
  const goalLimitUsage = getFreeTierUsage(userData, "maxActiveGoals");
  const shouldShowFreeGoalLimit =
    !isSignedOut &&
    currentPlanCode === "FREE" &&
    Number.isFinite(FREE_TIER_LIMITS.maxActiveGoals) &&
    goalLimitUsage.current > 0;
  const lastSavedLabel = getLastSavedLabel(userData, dashboardData.dailyExecution?.scheduledTodayTasks ?? []);
  const balanceRows = getLifeBalanceRows(visibleWheelOfLife);
  const otherGoals = useMemo(() => {
    const nonActive = visibleGoals.filter((goal) => goal.id !== visibleActiveTwelveWeekGoal?.id);
    return nonActive.length > 0 ? nonActive : dashboardData.dashboardActiveGoals;
  }, [dashboardData.dashboardActiveGoals, visibleActiveTwelveWeekGoal?.id, visibleGoals]);

  const activeTriggers = evaluateRescueTriggers({
    system: dashboardData.effectiveSystem,
    subscription: isSignedOut ? null : (userData.subscription ?? null),
    missedTasksCount: dashboardData.dailyExecution?.overdueOpenCount ?? 0,
    weekCompletionPercent: dashboardData.dailyExecution?.weekCompletion.percent ?? 0,
  }).filter((trigger) => trigger.kind !== dismissedTrigger);
  const topTrigger = activeTriggers[0] ?? null;

  useDashboardAnalytics({
    signedIn,
    demoMode,
    isConfigured,
    hasLocalTwelveWeekSystem: dashboardData.hasLocalTwelveWeekSystem,
    visibleActiveTwelveWeekGoal,
    activeSystemWeek: dashboardData.activeSystemWeek,
    effectiveSystem: dashboardData.effectiveSystem,
    currentPlanCode,
    topTrigger,
  });

  const dashboardTourSteps = isSignedOut ? [] : DASHBOARD_TOUR_STEPS;

  if (isSignedOut) {
    return (
      <Suspense fallback={<PublicVisitorFallback />}>
        <PublicVisitorView
          isDemo={demoMode}
          hasLocalData={hasSignedOutRealLocalData}
          onStart={handlePublicVisitorStart}
          onSignIn={() => handleAuthNavigate("signin")}
          onSignUp={() => handleAuthNavigate("signup")}
        />
      </Suspense>
    );
  }

  return (
    <div className="bg-app-bg text-app-ink">
      <div className="mx-auto flex w-full max-w-[1192px] flex-col gap-6 px-5 pb-10 pt-5 lg:gap-7 lg:px-12 lg:pb-16 lg:pt-8">
        <TrialCountdownBanner
          demoMode={demoMode}
          renewsAt={
            userData.subscription?.status === "trialing" ? (userData.subscription.renewsAt ?? undefined) : undefined
          }
          onOpenPlan={() => navigate("/billing/plan")}
        />

        {!dashboardData.effectiveSystem ? (
          <NewUserSetupView
            userData={userData}
            displayName={dashboardDisplayName}
            onContinue={(href) => navigate(href)}
            nextStepGuidance={dashboardData.dashboardNextAction}
          />
        ) : (
          <DashboardActiveLayout
            data={dashboardData}
            otherGoals={otherGoals}
            personalCoachContext={personalCoachContext}
            personalCoachSetupHref={dashboardData.dashboardNextAction.ctaTarget}
            userData={userData}
            displayName={dashboardDisplayName}
            caption={caption}
            lastSavedLabel={lastSavedLabel}
            balanceRows={balanceRows}
            topTrigger={topTrigger}
            completingTaskId={completingTaskId}
            planLoading={planLoading}
            hasPlan={Boolean(plan)}
            planError={planError}
            shouldShowFreeGoalLimit={shouldShowFreeGoalLimit}
            goalLimitUsage={goalLimitUsage}
            onOpenUpgrade={() => openUpgradeDialog("plan")}
            onRetryPlanLoad={dashboardPlanId ? handleRetryPlanLoad : undefined}
            onSelectGoal={(goal) => navigate(getGoalTarget(goal))}
            onAddGoal={() => navigate("/life-insight")}
            onCompletePrimaryTask={handleCompletePrimaryTask}
            onTriggerAction={() => {
              if (!topTrigger) return;
              const ctaHref = topTrigger.kind === "trial_ending" ? "/billing/plan" : "/12-week-system";
              trackRescueActionTaken({
                kind: topTrigger.kind,
                action: topTrigger.kind === "trial_ending" ? "upgrade" : "navigate_system",
                currentPlan: currentPlanCode,
              });
              navigate(ctaHref);
            }}
            onTriggerDismiss={() => {
              if (!topTrigger) return;
              dismissRescueTrigger(topTrigger.kind);
              trackRescueTriggerDismissed({ kind: topTrigger.kind, currentPlan: currentPlanCode });
              setDismissedTrigger(topTrigger.kind);
            }}
          />
        )}

        {!isSignedOut && userData.isHydratedFromDemo ? (
          <DemoDataNotice onOpenLifeBalance={() => navigate("/life-balance")} />
        ) : null}

        {/* Inline feedback button (desktop & mobile without floating overlap) */}
        <div className="flex justify-end">
          <Suspense fallback={null}>
            <FeedbackDialog
              source="dashboard"
              context="dashboard"
              triggerLabel="Góp ý"
              triggerClassName="border-app-line bg-app-surface text-app-ink-muted hover:bg-app-bg-subtle"
            />
          </Suspense>
        </div>
      </div>

      {isUpgradeDialogOpen ? (
        <Suspense fallback={null}>
          <UpgradePaywallDialog
            open={isUpgradeDialogOpen}
            onOpenChange={setIsUpgradeDialogOpen}
            context={upgradeContext}
            currentPlan={currentPlanCode}
            goalId={visibleActiveTwelveWeekGoal?.id}
            recommendedPlan={recommendedPlan}
            source="dashboard"
            onCheckoutComplete={onReload}
          />
        </Suspense>
      ) : null}
      {isTourOpen ? (
        <Suspense fallback={null}>
          <SpotlightTour
            open={isTourOpen}
            onOpenChange={setIsTourOpen}
            title="Tour Trang chính"
            description="Ba điểm chính để người mới mở vào là biết nên bắt đầu từ đâu."
            steps={dashboardTourSteps}
          />
        </Suspense>
      ) : null}
    </div>
  );
}

type DashboardData = ReturnType<typeof useDashboardDerivedData>;

function DashboardActiveLayout({
  data,
  otherGoals,
  personalCoachContext,
  personalCoachSetupHref,
  userData,
  displayName,
  caption,
  lastSavedLabel,
  balanceRows,
  topTrigger,
  completingTaskId,
  planLoading,
  hasPlan,
  planError,
  shouldShowFreeGoalLimit,
  goalLimitUsage,
  onOpenUpgrade,
  onRetryPlanLoad,
  onSelectGoal,
  onAddGoal,
  onCompletePrimaryTask,
  onTriggerAction,
  onTriggerDismiss,
}: {
  data: DashboardData;
  otherGoals: Goal[];
  personalCoachContext: PersonalCoachContext | null;
  personalCoachSetupHref: string;
  userData: UserData;
  displayName: string;
  caption: string;
  lastSavedLabel: string;
  balanceRows: LifeBalanceRow[];
  topTrigger: ReturnType<typeof evaluateRescueTriggers>[number] | null;
  completingTaskId: string | null;
  planLoading: boolean;
  hasPlan: boolean;
  planError: ReturnType<typeof usePlan12Week>["error"];
  shouldShowFreeGoalLimit: boolean;
  goalLimitUsage: { current: number; limit: number };
  onOpenUpgrade: () => void;
  onRetryPlanLoad?: () => void;
  onSelectGoal: (goal: Goal) => void;
  onAddGoal: () => void;
  onCompletePrimaryTask: (taskId: string) => void;
  onTriggerAction: () => void;
  onTriggerDismiss: () => void;
}) {
  const trendPoints =
    data.weeklyProgressPoints.length > 0
      ? data.weeklyProgressPoints
      : buildSystemWeeklyProgressPoints(data.effectiveSystem);
  const currentWeek = data.dailyExecution?.currentWeek ?? data.dashboardKpiCurrentWeek ?? 1;
  const totalWeeks = data.dashboardKpiTotalWeeks;
  const daysRemaining = getDaysRemainingInCycle(data.effectiveSystem?.endDate);
  const todayDateKey = formatDateInputValue(new Date());
  const weekTasks = useMemo(
    () => (data.effectiveSystem?.taskInstances ?? []).filter((t) => t.weekNumber === currentWeek),
    [currentWeek, data.effectiveSystem?.taskInstances],
  );
  const completedTodayTasks = useMemo(
    () => (data.dailyExecution?.scheduledTodayTasks ?? []).filter((t) => t.completed),
    [data.dailyExecution?.scheduledTodayTasks],
  );
  const mamMessage =
    (data.dailyExecution?.todayRemainingCount ?? 0) === 0
      ? "Xong một bước rồi. Mình giữ nhịp nhé."
      : (data.dailyExecution?.weekCompletion.percent ?? 0) < 40
        ? "Không sao nếu lệch nhịp. Bắt đầu lại từ một việc nhỏ."
        : "Mừng bạn quay lại. Mình bắt đầu nhẹ thôi.";

  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      {/* Page Header */}
      <div data-tour-id="dashboard-start-card">
        <DashboardHero
          caption={caption}
          currentWeek={currentWeek}
          totalWeeks={totalWeeks}
          displayName={displayName}
          lastSavedLabel={lastSavedLabel}
        />
      </div>

      <DashboardPlanStateNotice
        planLoading={planLoading}
        hasPlan={hasPlan}
        planError={planError}
        onRetry={onRetryPlanLoad}
      />

      {/* Signature 12-week Band */}
      <section className="flex flex-col gap-5 rounded-[var(--app-radius-card-lg)] bg-[var(--app-band)] px-[18px] pb-[18px] pt-5 text-white lg:gap-6 lg:px-8 lg:pb-[26px] lg:pt-[30px]">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start sm:gap-6">
          <div className="min-w-0">
            <h2 className="font-serif text-[20px] font-bold leading-snug tracking-[-0.01em] text-white lg:text-[22px]">
              {data.dashboardGoalTitle}
            </h2>
            <p className="mt-1 text-[15px] text-[#C4DACB]">
              Tuần {currentWeek} trên {totalWeeks}, còn {daysRemaining} ngày
            </p>
          </div>
          <Button variant="lime" size="sm" asChild className="hidden shrink-0 sm:inline-flex">
            <Link to="/12-week-system">Mở kế hoạch</Link>
          </Button>
        </div>
        <TwelveWeekPath currentWeek={currentWeek} totalWeeks={totalWeeks} message={mamMessage} />
      </section>

      {/* Row 2: Today task list (left) + Week pulse & Cú coach (right) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(290px,1fr)] lg:gap-8">
        <DailyFocusCard
          task={data.dailyExecution?.homePrimaryTask ?? null}
          secondaryTasks={data.dailyExecution?.homeSecondaryTasks ?? []}
          completedTasks={completedTodayTasks}
          goalTitle={data.dashboardGoalTitle}
          completedCount={data.dailyExecution?.todayCompletedCount ?? 0}
          totalCount={data.dailyExecution?.todayTotalCount ?? 0}
          reviewDueToday={Boolean(data.dailyExecution?.reviewDueToday)}
          completing={completingTaskId === data.dailyExecution?.homePrimaryTask?.id}
          onComplete={onCompletePrimaryTask}
        />

        <div className="flex flex-col gap-6">
          <WeeklyPulseCard
            currentWeek={currentWeek}
            totalWeeks={totalWeeks}
            completedCount={data.dailyExecution?.weekCompletion.completed ?? 0}
            totalCount={data.dailyExecution?.weekCompletion.total ?? 0}
            percent={data.dailyExecution?.weekCompletion.percent ?? 0}
            overdueOpenCount={data.dailyExecution?.overdueOpenCount ?? 0}
            reviewDueToday={Boolean(data.dailyExecution?.reviewDueToday)}
            weekTasks={weekTasks}
            todayDateKey={todayDateKey}
          />
          <PersonalCoachCard context={personalCoachContext} setupHref={personalCoachSetupHref} />
        </div>
      </div>

      {/* Free goal limit note */}
      {shouldShowFreeGoalLimit ? (
        <FreeGoalLimitCard
          current={goalLimitUsage.current}
          limit={goalLimitUsage.limit}
          onUpgrade={onOpenUpgrade}
        />
      ) : null}

      {data.dailyExecution?.reviewDueToday && data.dailyExecution.homePrimaryTask ? (
        <ReflectionPrompt currentWeek={data.dailyExecution.currentWeek} reviewHref="/12-week-system?tab=week" />
      ) : null}

      {topTrigger ? (
        <RescueAlert
          trigger={topTrigger}
          ctaLabel={topTrigger.kind === "trial_ending" ? "Mở Plus" : "Xem ngay"}
          onAction={onTriggerAction}
          onDismiss={onTriggerDismiss}
        />
      ) : null}

      <Suspense fallback={null}>
        <NewUserGuideBanner userData={userData} variant="compact" />
      </Suspense>

      {/* Row 3: 12-week trend (left) + Life balance (right) */}
      <div
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(290px,1fr)] lg:gap-8"
        data-secondary-insights-key={SECONDARY_INSIGHTS_OPEN_STORAGE_KEY}
      >
        <Suspense
          fallback={<div className="h-[280px] rounded-card border border-app-line bg-app-surface p-6" />}
        >
          <TwelveWeekTrendCard points={trendPoints} currentWeek={currentWeek} />
        </Suspense>
        <BalanceCard rows={balanceRows} />
      </div>

      {/* Row 4: Other goals + Vision board (left) + Daily Stoic (right) */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(290px,1fr)] lg:gap-8">
        <div className="flex flex-col gap-6">
          <ActiveGoalsCard goals={otherGoals} onSelectGoal={onSelectGoal} onAddGoal={onAddGoal} />
          <QuoteBlock />
        </div>
        <DailyStoicCard />
      </div>
    </div>
  );
}

function FreeGoalLimitCard({ current, limit, onUpgrade }: { current: number; limit: number; onUpgrade: () => void }) {
  return (
    <section
      className="flex flex-wrap items-center gap-3 rounded-[var(--app-radius-control)] bg-app-accent-soft px-4 py-3.5 text-[15px] text-app-ink"
      aria-label="Giới hạn gói Miễn phí"
    >
      <Gem className="size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
      <p className="min-w-[200px] flex-1 leading-normal">
        <strong className="font-semibold">
          Bạn đã dùng {current} trên {limit} mục tiêu của gói Miễn phí.
        </strong>{" "}
        Nâng cấp Plus để tạo thêm mục tiêu mới.
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onUpgrade}>
        Mở Plus
      </Button>
    </section>
  );
}

function TrialCountdownBanner({
  demoMode,
  renewsAt,
  onOpenPlan,
}: {
  demoMode: boolean;
  renewsAt?: string;
  onOpenPlan: () => void;
}) {
  if (!renewsAt || new Date(renewsAt) < new Date()) return null;

  const daysLeft = Math.max(0, Math.ceil((new Date(renewsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  // Bọc copy đếm ngược/hạn gói qua resolveModeAwareCopy: real mode luôn demo-free
  // (không rò rỉ "dùng thử"/"trên trình duyệt này"), demo mode giữ nguyên chuỗi gốc.
  // Req 8.1, 8.2, 8.3.
  const appMode: AppMode = demoMode ? "demo" : "real";
  const titleCopy = resolveModeAwareCopy(demoMode ? "Plus dùng thử:" : "Plus đang trong thời gian ưu đãi:", appMode);
  const detailCopy = resolveModeAwareCopy(
    `còn ${daysLeft} ngày ${demoMode ? "trên trình duyệt này" : "trên tài khoản này"}.`,
    appMode,
  );

  return (
    <section
      className="mb-5 surface-raised rounded-xl border border-app-line bg-app-surface p-4 text-sm text-app-ink-soft"
      aria-label="Thời hạn Plus"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <span>
          <span className="font-semibold text-app-ink">{titleCopy}</span> {detailCopy}
        </span>
        <button
          type="button"
          onClick={onOpenPlan}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-app-line bg-app-surface px-3 py-1.5 text-sm font-medium text-app-accent transition-colors duration-150 hover:bg-app-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/30 sm:ml-auto"
        >
          Chi tiết
        </button>
      </div>
    </section>
  );
}

function DashboardPlanStateNotice({
  planLoading,
  hasPlan,
  planError,
  onRetry,
}: {
  planLoading: boolean;
  hasPlan: boolean;
  planError: ReturnType<typeof usePlan12Week>["error"];
  onRetry?: () => void;
}) {
  const [dismissed, setDismissed] = useState(false);

  // Reset dismissed khi có lỗi mới
  const errorMessage = planError?.message ?? null;
  const prevErrorRef = useRef(errorMessage);
  if (errorMessage !== prevErrorRef.current) {
    prevErrorRef.current = errorMessage;
    if (errorMessage) setDismissed(false);
  }

  if (planLoading && !hasPlan) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-app-line/50 bg-app-surface/60 backdrop-blur-sm p-3 text-xs text-app-ink-muted">
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 opacity-60" />
        <span>Đang tải kế hoạch 12 tuần từ máy chủ…</span>
      </div>
    );
  }

  if (planError && !dismissed) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-app-status-warning/40 bg-app-status-warning/10 backdrop-blur-sm p-3 text-xs text-app-status-warning">
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="truncate">Không tải được kế hoạch từ máy chủ — dữ liệu hiển thị từ bộ nhớ cục bộ.</span>
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-app-status-warning/30 px-3 py-1 text-xs font-semibold transition-colors hover:bg-app-status-warning/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-warning/40"
            aria-label="Thử lại tải kế hoạch"
          >
            Thử lại
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md p-1 transition-colors hover:bg-app-status-warning/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-warning/40"
          aria-label="Đóng thông báo"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return null;
}

function DemoDataNotice({ onOpenLifeBalance }: { onOpenLifeBalance: () => void }) {
  return (
    <section className="mt-6 rounded-card border border-app-line bg-app-accent-soft p-5" aria-label="Dữ liệu mẫu">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-app-accent">Dữ liệu đang hiển thị là ví dụ mẫu</p>
          <p className="mt-1 text-sm leading-6 text-app-ink-soft">
            Cập nhật bánh xe cuộc sống của bạn để thay dữ liệu mẫu bằng thông tin thật.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLifeBalance}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--app-radius-control)] bg-app-accent px-3.5 py-2 text-sm font-medium text-[var(--app-ink-on-accent)] transition-colors duration-150 hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          Cập nhật ngay
        </button>
      </div>
    </section>
  );
}
