import { Gem, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { MamArtwork } from "@/app/components/shared/MascotArtwork";
import { SpotlightTour } from "@/app/components/SpotlightTour";
import { EmptyState } from "@/app/components/states/EmptyState";
import { ScreenStateView } from "@/app/components/states/ScreenStateView";
import { useScreenDataState } from "@/app/components/states/useScreenDataState";
import { UpgradePaywallDialog } from "@/app/components/UpgradePaywallDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/app/components/ui/alert-dialog";
import { Button } from "@/app/components/ui/button";
import { useOptionalAutoCloudSyncContext } from "@/features/plan12week/hooks/AutoCloudSyncProvider";
import { enqueueStoredMutation } from "@/features/plan12week/persistence/mutationQueue";
import { getPlanLink } from "@/features/plan12week/persistence/planLinkStore";
import { commitTwelveWeekTaskCompletion } from "@/features/plan12week/persistence/taskCompletionMutation";
import { getTwelveWeekClientPlanId } from "@/features/plan12week/persistence/twelveWeekImportPayload";
import { isApiBaseUrlConfigured } from "@/lib/api/apiClient";
import { getBackendGoalId } from "@/lib/api/goalLinkStore";
import { useOptionalAuthContext } from "@/lib/auth/AuthContext";
import { useBackendProgressOverlayMap } from "../hooks/useBackendProgressOverlay";
import { usePageTour } from "../hooks/usePageTour";
import { usePlanEntitlements } from "../hooks/usePlanEntitlements";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { soundService } from "../services/soundService";
import { isRealMode, shouldEnable12WeekGoalTombstoneSync } from "../utils/app-mode";
import { celebrateSpark, celebrateSpotlight } from "../utils/experience";
import { FREE_TIER_LIMITS, hasReachedLimit } from "../utils/feature-entitlements";
import {
  APP_STORAGE_KEYS,
  calculateGoalProgress,
  clearGoalPlanningDrafts,
  deleteGoal as deleteLocalGoal,
  type Goal,
  getCalendarDayDifference,
  getGoalExecutionStats,
  getUserData,
  recomputeGoalProgressFromWeeks,
  saveUserData,
  type UserData,
  updateGoal,
} from "../utils/storage";
import {
  GOALTRACKER_TOUR_STEPS,
  GoalCard,
  GoalFilterChips,
  GoalListSkeleton,
  GoalTrackerSkeleton,
} from "./GoalTracker/components";

export function GoalTracker() {
  const { userData, reloadUserData } = useSyncedUserData();
  const authContext = useOptionalAuthContext();
  const [goalToDelete, setGoalToDelete] = useState<string | null>(null);

  if (!userData) {
    return <GoalTrackerSkeleton />;
  }

  return (
    <GoalTrackerContent
      userData={userData}
      goalToDelete={goalToDelete}
      setGoalToDelete={setGoalToDelete}
      onReload={reloadUserData}
      canSyncRemoteDelete={isRealMode() && isApiBaseUrlConfigured() && Boolean(authContext?.user)}
    />
  );
}

function GoalTrackerContent({
  userData,
  goalToDelete,
  setGoalToDelete,
  onReload,
  canSyncRemoteDelete,
}: {
  userData: UserData;
  goalToDelete: string | null;
  setGoalToDelete: (value: string | null) => void;
  onReload: () => void;
  canSyncRemoteDelete: boolean;
}) {
  const navigate = useNavigate();
  const { isTourOpen, setIsTourOpen } = usePageTour("goaltracker");
  const autoCloudSync = useOptionalAutoCloudSyncContext();
  const reload = onReload;
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "12week" | "simple" | "dueSoon" | "atRisk" | "completed">(
    "all",
  );
  const [viewUserData, setViewUserData] = useState(userData);
  const [isGoalLimitPaywallOpen, setIsGoalLimitPaywallOpen] = useState(false);
  const [locallyUpdatedSystemGoalIds, setLocallyUpdatedSystemGoalIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setViewUserData(userData);
  }, [userData]);

  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);

  const { currentPlanCode } = usePlanEntitlements(viewUserData);

  const goals = useMemo(
    () =>
      [...viewUserData.goals].sort((left, right) => {
        const leftProgress = calculateGoalProgress(left);
        const rightProgress = calculateGoalProgress(right);
        if ((leftProgress === 100) !== (rightProgress === 100)) {
          return leftProgress === 100 ? 1 : -1;
        }
        const leftDays = getCalendarDayDifference(left.deadline) ?? Number.MAX_SAFE_INTEGER;
        const rightDays = getCalendarDayDifference(right.deadline) ?? Number.MAX_SAFE_INTEGER;
        if (leftDays !== rightDays) return leftDays - rightDays;
        return left.title.localeCompare(right.title, "vi");
      }),
    [viewUserData.goals],
  );

  const backendSystemsByGoalId = useBackendProgressOverlayMap(
    useMemo(
      () =>
        goals
          .filter((goal) => Boolean(goal.twelveWeekSystem))
          .map((goal) => ({
            goalId: goal.id,
            system: goal.twelveWeekSystem,
          })),
      [goals],
    ),
  );

  const effectiveGoals = useMemo(
    () =>
      goals.map((goal) => {
        if (!goal.twelveWeekSystem) return goal;
        if (locallyUpdatedSystemGoalIds.has(goal.id)) return goal;
        const effectiveSystem = backendSystemsByGoalId.get(goal.id);
        if (!effectiveSystem) return goal;
        return { ...goal, twelveWeekSystem: effectiveSystem };
      }),
    [backendSystemsByGoalId, goals, locallyUpdatedSystemGoalIds],
  );

  const goalsWithMetadata = useMemo(() => {
    return effectiveGoals.map((goal) => {
      const progress = calculateGoalProgress(goal);
      const daysLeft = getCalendarDayDifference(goal.deadline);
      const isOverdue = daysLeft !== null && daysLeft < 0 && progress < 100;
      const isNearDeadline = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && progress < 100;
      const stats = getGoalExecutionStats(goal);
      const isAtRisk = isOverdue || stats.reviewDueToday;
      const isCompleted = progress === 100;
      const isTwelveWeek = Boolean(goal.twelveWeekSystem);
      const isSimple = !isTwelveWeek;

      return {
        goal,
        progress,
        daysLeft,
        isOverdue,
        isNearDeadline,
        isAtRisk,
        isCompleted,
        isTwelveWeek,
        isSimple,
      };
    });
  }, [effectiveGoals]);

  const filteredGoalsWithMetadata = useMemo(() => {
    let result = goalsWithMetadata;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        ({ goal }) => goal.title.toLowerCase().includes(q) || goal.description?.toLowerCase().includes(q),
      );
    }

    if (activeFilter === "12week") {
      result = result.filter(({ isTwelveWeek }) => isTwelveWeek);
    } else if (activeFilter === "simple") {
      result = result.filter(({ isSimple }) => isSimple);
    } else if (activeFilter === "dueSoon") {
      result = result.filter(({ isNearDeadline }) => isNearDeadline);
    } else if (activeFilter === "atRisk") {
      result = result.filter(({ isAtRisk }) => isAtRisk);
    } else if (activeFilter === "completed") {
      result = result.filter(({ isCompleted }) => isCompleted);
    }

    return result;
  }, [goalsWithMetadata, searchQuery, activeFilter]);

  const hasGoals = effectiveGoals.length > 0;
  const reachedFreeGoalLimit = currentPlanCode === "FREE" && hasReachedLimit(viewUserData, "maxActiveGoals");

  const [goalsLoadFailed, setGoalsLoadFailed] = useState(false);
  const handleGoalsRetry = useCallback(() => {
    setGoalsLoadFailed(false);
    reload();
  }, [reload]);

  const goalsScreenState = useScreenDataState({
    status: goalsLoadFailed ? "error" : "ready",
    isEmpty: !hasGoals,
    onRetry: handleGoalsRetry,
  });

  const hasRealLifeBalance =
    viewUserData.onboardingCompleted && viewUserData.currentWheelOfLife.some((area) => area.score > 0);
  const goalFlowStartHref = hasRealLifeBalance ? "/life-insight" : "/onboarding";

  const displayTwelveWeekGoals = useMemo(
    () => filteredGoalsWithMetadata.filter(({ isTwelveWeek }) => isTwelveWeek).map(({ goal }) => goal),
    [filteredGoalsWithMetadata],
  );

  const displayStandardGoals = useMemo(
    () => filteredGoalsWithMetadata.filter(({ isSimple }) => isSimple).map(({ goal }) => goal),
    [filteredGoalsWithMetadata],
  );

  const openTwelveWeekCenter = (goalId: string, tab: "today" | "week" = "today") => {
    localStorage.setItem(APP_STORAGE_KEYS.latest12WeekGoalId, goalId);
    localStorage.setItem(APP_STORAGE_KEYS.latest12WeekSystemGoalId, goalId);
    navigate(tab === "week" ? "/12-week-system?tab=week" : "/12-week-system");
  };

  const handleStartGuidedGoalFlow = () => {
    if (hasReachedLimit(viewUserData, "maxActiveGoals")) {
      setIsGoalLimitPaywallOpen(true);
      return;
    }
    clearGoalPlanningDrafts();
    navigate(goalFlowStartHref);
  };

  const handleStartDirectGoalFlow = () => {
    if (hasReachedLimit(viewUserData, "maxActiveGoals")) {
      setIsGoalLimitPaywallOpen(true);
      return;
    }
    clearGoalPlanningDrafts();
    navigate("/smart-goal-setup");
  };

  const handleToggleTask = (goalId: string, taskId: string) => {
    const goal = viewUserData.goals.find((item) => item.id === goalId);
    if (!goal) return;

    if (goal.twelveWeekSystem) {
      const task = goal.twelveWeekSystem.taskInstances.find((item) => item.id === taskId);
      if (!task) return;

      const previousProgress = calculateGoalProgress(goal);
      const nextCompleted = !task.completed;
      const now = Date.now();
      const previousViewUserData = viewUserData;
      const nextSystem = {
        ...goal.twelveWeekSystem,
        taskInstances: goal.twelveWeekSystem.taskInstances.map((item) =>
          item.id === taskId
            ? {
                ...item,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date(now).toISOString() : undefined,
                lastModifiedAt: now,
              }
            : item,
        ),
      };

      setViewUserData((current) => ({
        ...current,
        goals: current.goals.map((item) => (item.id === goalId ? { ...item, twelveWeekSystem: nextSystem } : item)),
      }));

      const completionResult = commitTwelveWeekTaskCompletion({
        goalId,
        taskId,
        completed: nextCompleted,
        now,
      });
      if (completionResult.status === "local_save_failed") {
        setViewUserData(previousViewUserData);
        toast.error("Không thể cập nhật, vui lòng thử lại");
        return;
      }
      if (completionResult.status !== "applied") {
        setViewUserData(getUserData());
        return;
      }

      setLocallyUpdatedSystemGoalIds((current) => new Set(current).add(goalId));
      const afterData = getUserData();
      setViewUserData(afterData);
      const refreshedProgress = recomputeGoalProgressFromWeeks(goalId) ?? previousProgress;
      const justCompletedGoal = previousProgress < 100 && refreshedProgress === 100;

      if (nextCompleted) {
        if (justCompletedGoal) {
          celebrateSpotlight({ x: 0.82, y: 0.14 });
          soundService.success();
        } else {
          celebrateSpark({ x: 0.82, y: 0.14 });
          soundService.click();
        }
        toast.success(justCompletedGoal ? "Mục tiêu vừa chạm mốc 100%." : "Đã chốt thêm một bước nhỏ.");
      }

      return;
    }

    const previousProgress = calculateGoalProgress(goal);
    const taskWasCompleted = Boolean(goal.tasks.find((task) => task.id === taskId)?.completed);
    const nextCompleted = !taskWasCompleted;
    const now = Date.now();
    const previousViewUserData = viewUserData;
    const nextTasks = goal.tasks.map((task) =>
      task.id === taskId ? { ...task, completed: nextCompleted, lastModifiedAt: now } : task,
    );

    setViewUserData((current) => ({
      ...current,
      goals: current.goals.map((item) => (item.id === goalId ? { ...item, tasks: nextTasks } : item)),
    }));

    try {
      const latestGoal = getUserData().goals.find((item) => item.id === goalId) ?? goal;
      updateGoal(goalId, {
        tailwindClass: "update-goal",
        tasks: latestGoal.tasks.map((task) =>
          task.id === taskId ? { ...task, completed: nextCompleted, lastModifiedAt: now } : task,
        ),
      } as Partial<Goal>);
    } catch {
      setViewUserData(previousViewUserData);
      toast.error("Không thể cập nhật, vui lòng thử lại");
      return;
    }

    const afterData = getUserData();
    const refreshedGoal = afterData.goals.find((item) => item.id === goalId);
    const refreshedProgress = refreshedGoal ? calculateGoalProgress(refreshedGoal) : previousProgress;
    const justCompletedGoal = previousProgress < 100 && refreshedProgress === 100;

    if (!taskWasCompleted) {
      if (justCompletedGoal) {
        celebrateSpotlight({ x: 0.82, y: 0.14 });
        soundService.success();
      } else {
        celebrateSpark({ x: 0.82, y: 0.14 });
        soundService.click();
      }
      toast.success(justCompletedGoal ? "Mục tiêu vừa chạm mốc 100%." : "Đã chốt thêm một bước nhỏ.");
    }

    reload();
  };

  const handleConfirmDeleteGoal = () => {
    if (!goalToDelete) return;
    const deletedGoalId = goalToDelete;
    const snapshot = getUserData();
    const backendGoalId = getBackendGoalId(deletedGoalId);
    const backendPlanId = getPlanLink(deletedGoalId)?.planId ?? null;
    const clientPlanId = getTwelveWeekClientPlanId(deletedGoalId);
    const shouldQueueRemoteDelete =
      canSyncRemoteDelete && shouldEnable12WeekGoalTombstoneSync() && Boolean(backendPlanId || backendGoalId);

    deleteLocalGoal(deletedGoalId);
    setViewUserData((current) => ({
      ...current,
      goals: current.goals.filter((goal) => goal.id !== deletedGoalId),
    }));
    setGoalToDelete(null);
    reload();

    if (shouldQueueRemoteDelete) {
      const deletedAt = new Date().toISOString();
      if (backendGoalId) {
        enqueueStoredMutation({
          kind: "goal_deleted",
          goalId: deletedGoalId,
          planId: clientPlanId,
          payload: {
            clientGoalId: deletedGoalId,
            backendGoalId,
            backendPlanId: backendPlanId ?? undefined,
            deletedAt,
          },
        });
      }
      if (backendPlanId) {
        enqueueStoredMutation({
          kind: "plan_deleted",
          goalId: deletedGoalId,
          planId: clientPlanId,
          payload: {
            clientPlanId,
            backendPlanId,
            clientGoalId: deletedGoalId,
            deletedAt,
          },
        });
      }
      void autoCloudSync?.triggerDrainOnly();
      toast.success("Mục tiêu đã được xóa.");
      return;
    }

    toast.success("Mục tiêu đã được xóa.", {
      action: {
        label: "Hoàn tác",
        onClick: () => {
          saveUserData(snapshot);
          setViewUserData(snapshot);
          reload();
          toast.info("Đã khôi phục mục tiêu.");
        },
      },
    });
  };

  const filterCounts = useMemo(() => {
    return {
      all: goalsWithMetadata.length,
      twelveWeek: goalsWithMetadata.filter(({ isTwelveWeek }) => isTwelveWeek).length,
      simple: goalsWithMetadata.filter(({ isSimple }) => isSimple).length,
      dueSoon: goalsWithMetadata.filter(({ isNearDeadline }) => isNearDeadline).length,
      atRisk: goalsWithMetadata.filter(({ isAtRisk }) => isAtRisk).length,
      completed: goalsWithMetadata.filter(({ isCompleted }) => isCompleted).length,
    };
  }, [goalsWithMetadata]);

  return (
    <div className="mx-auto flex w-full max-w-[1192px] min-w-0 flex-col gap-6 px-5 pb-12 pt-5 lg:gap-7 lg:px-12 lg:pb-16 lg:pt-8">
      <UpgradePaywallDialog
        open={isGoalLimitPaywallOpen}
        onOpenChange={setIsGoalLimitPaywallOpen}
        context="plan"
        currentPlan={currentPlanCode}
        title={`Bạn đã có ${FREE_TIER_LIMITS.maxActiveGoals} mục tiêu`}
        description="Nâng cấp Plus để tạo thêm mục tiêu. Dữ liệu hiện có vẫn được giữ nguyên."
        source="goal_tracker"
      />

      <AlertDialog
        open={Boolean(goalToDelete)}
        onOpenChange={(open) => {
          if (!open) setGoalToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa mục tiêu này?</AlertDialogTitle>
            <AlertDialogDescription>
              Hành động này không thể hoàn tác. Mục tiêu và toàn bộ việc liên quan sẽ bị xóa vĩnh viễn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDeleteGoal}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Page Header matching mockup 32 */}
      <header
        data-tour-id="goaltracker-hero"
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Mục tiêu
        </h1>

        {hasGoals ? (
          <Button
            type="button"
            variant="outline"
            onClick={handleStartGuidedGoalFlow}
            className="min-h-11 w-full bg-app-surface sm:w-auto"
          >
            <Plus className="size-4" aria-hidden="true" />
            Thêm mục tiêu
          </Button>
        ) : null}
      </header>

      {/* Filter chips + optional search when user has goals */}
      {hasGoals ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <GoalFilterChips activeFilter={activeFilter} setActiveFilter={setActiveFilter} counts={filterCounts} />
          {effectiveGoals.length > 3 ? (
            <div className="relative w-full sm:w-[240px]">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-app-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Tìm kiếm mục tiêu"
                placeholder="Tìm mục tiêu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-10 w-full rounded-control border border-app-line bg-app-surface pl-10 pr-3.5 text-[14px] text-app-ink placeholder:text-app-ink-muted focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/25"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Main goals area */}
      <div data-tour-id="goaltracker-goals" className="min-w-0 space-y-6">
        <ScreenStateView
          state={goalsScreenState.kind}
          onRetry={goalsScreenState.retry}
          errorDescription="Chưa tải được danh sách mục tiêu. Dữ liệu cục bộ của bạn vẫn được giữ nguyên. Hãy thử lại."
          loadingFallback={<GoalListSkeleton />}
          empty={
            <section className="surface-raised flex flex-col items-start gap-5 rounded-card border border-app-line bg-app-surface px-5 py-7 lg:p-12">
              <span className="sm:hidden">
                <MamArtwork width={72} title="Mầm" />
              </span>
              <span className="hidden sm:block">
                <MamArtwork width={92} title="Mầm" />
              </span>
              <div>
                <h2 className="font-serif text-[22px] font-bold leading-snug text-app-ink">
                  Bạn muốn đạt điều gì trước tiên?
                </h2>
                <p className="mt-1.5 max-w-[480px] text-[15px] leading-relaxed text-app-ink-muted">
                  Bắt đầu với một mục tiêu 12 tuần. Chúng tôi giúp bạn chia nó thành việc mỗi ngày.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                  onClick={handleStartGuidedGoalFlow}
                >
                  Tạo mục tiêu 12 tuần
                </Button>
                <Button type="button" variant="outline" size="lg" onClick={handleStartDirectGoalFlow}>
                  Thêm mục tiêu đơn giản
                </Button>
              </div>
            </section>
          }
        >
          <div className="space-y-6">
            {/* Featured 12-week goals */}
            {displayTwelveWeekGoals.length > 0 ? (
              <div className="space-y-4">
                {displayTwelveWeekGoals.map((goal) => {
                  const meta = goalsWithMetadata.find((m) => m.goal.id === goal.id);
                  return (
                    <GoalCard
                      key={goal.id}
                      goal={goal}
                      currentPlanCode={currentPlanCode}
                      progress={meta?.progress ?? 0}
                      isOverdue={meta?.isOverdue ?? false}
                      isNearDeadline={meta?.isNearDeadline ?? false}
                      handleToggleTask={handleToggleTask}
                      openTwelveWeekCenter={openTwelveWeekCenter}
                      setGoalToDelete={setGoalToDelete}
                    />
                  );
                })}
              </div>
            ) : null}

            {/* Other / standard goals in a flat list card matching mockup 32 */}
            {displayStandardGoals.length > 0 ? (
              <section aria-labelledby="other-goals-heading" className="space-y-3">
                <h2 id="other-goals-heading" className="font-serif text-[20px] font-bold text-app-ink">
                  Mục tiêu khác
                </h2>
                <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
                  {displayStandardGoals.map((goal) => {
                    const meta = goalsWithMetadata.find((m) => m.goal.id === goal.id);
                    return (
                      <GoalCard
                        key={goal.id}
                        goal={goal}
                        currentPlanCode={currentPlanCode}
                        progress={meta?.progress ?? 0}
                        isOverdue={meta?.isOverdue ?? false}
                        isNearDeadline={meta?.isNearDeadline ?? false}
                        handleToggleTask={handleToggleTask}
                        openTwelveWeekCenter={openTwelveWeekCenter}
                        setGoalToDelete={setGoalToDelete}
                      />
                    );
                  })}
                </div>
              </section>
            ) : null}

            {filteredGoalsWithMetadata.length === 0 ? (
              <EmptyState
                variant="dashed"
                title="Không tìm thấy mục tiêu"
                description={
                  searchQuery.trim()
                    ? `Không tìm thấy mục tiêu nào khớp với "${searchQuery}"`
                    : "Không tìm thấy mục tiêu nào phù hợp với bộ lọc hiện tại."
                }
                actions={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchQuery("");
                      setActiveFilter("all");
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                }
              />
            ) : null}

            {/* Free-tier limit note matching mockup 32 */}
            {reachedFreeGoalLimit ? (
              <div className="flex flex-col gap-3 rounded-card bg-app-accent-soft/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 text-[14px] leading-relaxed text-app-ink">
                  <Gem className="mt-0.5 size-5 shrink-0 text-app-accent" aria-hidden="true" />
                  <p>
                    <strong className="font-semibold">
                      Bạn đã dùng {effectiveGoals.length} trên {FREE_TIER_LIMITS.maxActiveGoals} mục tiêu của gói Miễn
                      phí.
                    </strong>{" "}
                    Nâng cấp Plus để tạo thêm mục tiêu mới.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 shrink-0 self-start bg-app-surface sm:self-center"
                  onClick={() => setIsGoalLimitPaywallOpen(true)}
                >
                  Mở Plus
                </Button>
              </div>
            ) : null}

            {/* Vision board banner card matching mockup 32 */}
            <section
              aria-label="Thẻ vision board"
              className="overflow-hidden rounded-card border border-app-line bg-app-surface lg:flex lg:items-center"
            >
              <div className="h-[190px] w-full shrink-0 overflow-hidden bg-app-bg-subtle lg:h-[230px] lg:w-[440px]">
                <img
                  src="/vision_board_detail.png"
                  alt="Vision board mục tiêu"
                  className="h-full w-full object-cover object-center dark:brightness-[0.88]"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="flex flex-col gap-2 p-5 lg:p-8">
                <h2 className="font-serif text-[20px] font-bold leading-snug text-app-ink lg:text-[22px]">
                  Mỗi mục tiêu là một chương bạn đang viết.
                </h2>
                <Link
                  to="/gallery"
                  className="text-[14px] font-semibold text-app-accent underline-offset-4 hover:underline"
                >
                  Mở vision board
                </Link>
              </div>
            </section>
          </div>
        </ScreenStateView>
      </div>

      <SpotlightTour
        open={isTourOpen}
        onOpenChange={setIsTourOpen}
        title="Hướng dẫn Mục tiêu"
        description="Ba điểm quan trọng để bạn biết nên tạo, theo dõi và xử lý mục tiêu ở đâu."
        steps={GOALTRACKER_TOUR_STEPS}
      />
    </div>
  );
}
