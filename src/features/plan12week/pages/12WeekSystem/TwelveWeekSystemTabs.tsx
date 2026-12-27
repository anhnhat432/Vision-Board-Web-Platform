import { type ReactNode, Suspense } from "react";
import type { NavigateFunction } from "react-router";
import { motion } from "motion/react";
import { TabErrorBoundary } from "@/app/components/TabErrorBoundary";
import { CycleReviewPanel } from "@/app/components/twelve-week/CycleReviewPanel";
import { ProgressSummaryCard } from "@/app/components/twelve-week/ProgressSummaryCard";
import type {
  BackendConnectionStatus,
  MutationQueueManualSyncStatus,
} from "@/app/components/twelve-week/TwelveWeekSettingsShared";
import type { TwelveWeekWeeklyReviewForm } from "@/app/components/twelve-week/TwelveWeekWeekTab";
import type { WeeklyReviewNextWeekHandoffResult } from "@/app/components/twelve-week/WeeklyReviewNextWeekHandoff";
import { Tabs, TabsList, TabsTrigger } from "@/app/components/ui/tabs";
import type { BackendPlanHydrationResult } from "@/app/hooks/useBackendPlanHydration";
import type { BillingActionSnapshot, BillingProviderStatus } from "@/app/utils/billing-contract";
import type { BrowserNotificationStatus, OutboxSyncSnapshot } from "@/app/utils/production";
import type {
  AppPreferences,
  EntitlementKey,
  FunnelStepSummary,
  Goal,
  InAppReminder,
  LeadIndicator,
  PricingPlanCode,
  SyncOutboxItem,
  TimeBlock,
  TwelveWeekSystem,
  TwelveWeekTaskInstance,
  UniversalDailyCheckIn,
  UniversalWeeklyReview,
} from "@/app/utils/storage-types";
import type {
  PremiumFeatureContext,
  SuggestedNextWeekPlan,
  WeeklyReviewPremiumInsight,
} from "@/app/utils/twelve-week-premium/types";
import type {
  DailyMood,
  HeatmapCell,
  ReentryMode,
  RescuePlanSummary,
  TacticBreakdownItem,
  WeekTrendPoint,
} from "@/app/utils/twelve-week-system-ui";
import { TaskBoard } from "@/features/plan12week/components/TaskBoard";
import type {
  ExecutionInsight,
  NextWeekRecommendation,
  RescueModeStatus,
  WeeklyReviewViewModel,
} from "@/features/plan12week/logic";
import type { CycleSummary } from "@/features/plan12week/logic/cycleReview";
import { TwelveWeekTabFallback } from "./components";
import { PlanOverview, WeekEditor, WeeklyReview } from "./lazyTabs";

const TWELVE_WEEK_SECTION_TABS = [
  { value: "today", label: "Hôm nay" },
  { value: "week", label: "Tuần" },
  { value: "progress", label: "Tiến độ" },
  { value: "settings", label: "Cài đặt" },
] satisfies Array<{ value: string; label: string }>;

type TaskToggleResult = boolean | undefined;

interface TwelveWeekSystemTabsProps {
  noticeSlot?: ReactNode;
  activeTab: string;
  handleTabChange: (value: string) => void;
  setActiveTab: (value: string) => void;
  tabPanelId: string;
  isCycleReviewMode: boolean;
  activeGoal: Goal;
  system: TwelveWeekSystem;
  handleSaveCycleReview: (input: { lessons: string[]; summary: CycleSummary }) => void;
  handleStartNewCycle: (input: { lessons: string[]; summary: CycleSummary }) => void;
  handleRenameActiveGoal: (title: string) => void;
  onOpenFocusTab?: () => void;
  onOpenGoals?: () => void;
  aspirationalVisionSummary: string | null;
  currentWeek: number;
  currentWeekRange: { start: string; end: string } | null;
  currentPlanFocus: string | null;
  currentPlanMilestone: string | null;
  reviewDueToday: boolean;
  suppressTodayReviewDueBanner?: boolean;
  reviewStatusLabel: string;
  currentWeekScoreValue: number;
  weekCompletion: { completed: number; total: number; percent: number };
  coreTacticCount: number;
  optionalTacticCount: number;
  missedTasks: TwelveWeekTaskInstance[];
  todayQueue: TwelveWeekTaskInstance[];
  currentWeekOpenTasks: TwelveWeekTaskInstance[];
  todayDateKey: string;
  todayCompletedCount: number;
  todayRemainingCount: number;
  overdueOpenCount: number;
  optionalOpenThisWeekCount: number;
  firstPriorityTask: TwelveWeekTaskInstance | null;
  secondaryTodayTasks: TwelveWeekTaskInstance[];
  hasSmartRescue: boolean;
  rescuePlanSummary: RescuePlanSummary | null;
  dailyMood: DailyMood;
  dailyNote: string;
  latestCheckIn: UniversalDailyCheckIn | null;
  onReentry: (mode: ReentryMode) => void;
  onApplyRecommendedReentry: () => void;
  onOpenSmartRescue: () => void;
  onToggleTask: (taskInstanceId: string, completed: boolean) => TaskToggleResult | Promise<TaskToggleResult>;
  onDailyMoodChange: (mood: DailyMood) => void;
  onDailyNoteChange: (note: string) => void;
  onSaveCheckIn: () => void;
  onOpenWeekTab?: () => void;
  onNavigateToSetup?: () => void;
  rescueStatus: RescueModeStatus | null;
  onPickTinyTask?: () => void;
  onReviewPlan?: () => void;
  onRescheduleTaskWithinWeek: (taskInstanceId: string) => void;
  onRescheduleTaskToNextWeek: (taskInstanceId: string) => void;
  onSkipNonCoreTask: (taskInstanceId: string) => void;
  currentLagMetricValue: string;
  coreIndicators: LeadIndicator[];
  optionalIndicators: LeadIndicator[];
  activePlanCode: PricingPlanCode;
  hasPremiumReviewInsights: boolean;
  premiumReviewInsight: WeeklyReviewPremiumInsight | null;
  suggestedNextWeekPlan: SuggestedNextWeekPlan | null;
  weeklyForm: TwelveWeekWeeklyReviewForm;
  currentReview: UniversalWeeklyReview | null;
  onWeeklyFormChange: <K extends keyof TwelveWeekWeeklyReviewForm>(
    field: K,
    value: TwelveWeekWeeklyReviewForm[K],
  ) => void;
  onApplySuggestedPlan: () => void;
  onOpenPremiumInsights: () => void;
  onSaveWeeklyReview: (weekNumber: number) => Promise<{ status: "saved" | "failed" }>;
  onPrepareReviewEdit: (weekNumber: number) => boolean;
  onResetReviewForm: () => boolean;
  onApplyNextWeekHandoff: (
    weekNumber: number,
    selection: { applyPriority: boolean; applyWorkload: boolean },
  ) => Promise<WeeklyReviewNextWeekHandoffResult>;
  onOpenTodayTab?: () => void;
  nextWeekRecommendation: NextWeekRecommendation | null;
  weeklyReviewViewModels: Readonly<Record<number, WeeklyReviewViewModel>>;
  showFullProgress: boolean;
  setShowFullProgress: (show: boolean) => void;
  averageScore: number;
  reviewDoneCount: number;
  milestoneItems: Array<{ label: string; value: string }>;
  hasAdvancedAnalytics: boolean;
  executionHeatmap: HeatmapCell[];
  weeklyTrend: WeekTrendPoint[];
  tacticBreakdown: TacticBreakdownItem[];
  executionInsights: ReadonlyArray<ExecutionInsight>;
  navigate: NavigateFunction;
  backendConnectionStatus: BackendConnectionStatus;
  activeEntitlementKeys: EntitlementKey[];
  billingProviderStatus: BillingProviderStatus;
  lastEntitlementSyncSnapshot: BillingActionSnapshot | null;
  lastRestoreAccessSnapshot: BillingActionSnapshot | null;
  lastBackendHydrationResult: BackendPlanHydrationResult | null;
  appPreferences: AppPreferences;
  funnelSteps: FunnelStepSummary[];
  monetizationSteps: FunnelStepSummary[];
  browserNotificationStatus: BrowserNotificationStatus;
  lastSyncSnapshot: OutboxSyncSnapshot | null;
  pendingOutboxCount: number;
  archivedOutboxCount: number;
  eventCount: number;
  activeReminders: InAppReminder[];
  recentOutboxItems: SyncOutboxItem[];
  isSyncingEntitlements: boolean;
  isRestoringPlanAccess: boolean;
  isHydratingBackendPlans: boolean;
  isResolvingBackendPlanConflicts: boolean;
  mutationQueueSyncStatus: MutationQueueManualSyncStatus;
  handleReviewDayChange: (day: string) => void;
  handleReminderTimeChange: (time: string) => void;
  handleLoadPreferenceChange: (pref: string) => void;
  handleStatusChange: (status: string) => void;
  handleTacticPriorityChange: (tacticId: string | undefined, value: string) => void;
  handleTacticTypeChange: (tacticId: string | undefined, value: string) => void;
  handleTimeBlocksChange: (blocks: TimeBlock[]) => void;
  handlePreferenceToggle: <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => void;
  handleArchivePendingOutbox: () => void;
  handleRestoreArchivedOutbox: () => void;
  handleOpenReminder: (reminder: InAppReminder) => void;
  handleExportLocalData: () => void;
  handleExportCloudWorkspace: () => void;
  handleDeleteCloudWorkspace: () => void;
  handleBrowserNotificationToggle: (value: boolean) => Promise<void>;
  handleRunOutboxSync: () => void;
  handleOutboxItemToggle: (item: SyncOutboxItem) => void;
  handleClearEventLog: () => void;
  handleClearArchivedOutbox: () => void;
  setIsClearLocalDialogOpen: (open: boolean) => void;
  handleDeleteAllData: () => void;
  setIsDeleteDataDialogOpen: (open: boolean) => void;
  setIsResetDialogOpen: (open: boolean) => void;
  handleOpenUpgradeDialog: (context: PremiumFeatureContext, planCode: Exclude<PricingPlanCode, "FREE">) => void;
  handleSyncEntitlements: () => void;
  handleRestorePlanAccess: () => void;
  handleHydrateBackendPlans: () => void;
  handleRunMutationQueueSync: () => void;
  handleKeepLocalPlanForConflicts: (goalId: string) => Promise<void>;
  handleUseBackendPlanForConflicts: (goalId: string) => Promise<void>;
  handleUseCloudVersion: () => void;
  handleOpenBillingPortal: () => void;
}

export function TwelveWeekSystemTabs({
  noticeSlot,
  activeTab,
  handleTabChange,
  setActiveTab,
  tabPanelId,
  isCycleReviewMode,
  activeGoal,
  system,
  handleSaveCycleReview,
  handleStartNewCycle,
  handleRenameActiveGoal,
  aspirationalVisionSummary,
  currentWeek,
  currentWeekRange,
  currentPlanFocus,
  currentPlanMilestone,
  reviewDueToday,
  suppressTodayReviewDueBanner = false,
  reviewStatusLabel,
  currentWeekScoreValue,
  weekCompletion,
  coreTacticCount,
  optionalTacticCount,
  missedTasks,
  todayQueue,
  currentWeekOpenTasks,
  todayDateKey,
  todayCompletedCount,
  todayRemainingCount,
  overdueOpenCount,
  optionalOpenThisWeekCount,
  firstPriorityTask,
  secondaryTodayTasks,
  hasSmartRescue,
  rescuePlanSummary,
  dailyMood,
  dailyNote,
  latestCheckIn,
  onReentry,
  onApplyRecommendedReentry,
  onOpenSmartRescue,
  onToggleTask,
  onDailyMoodChange,
  onDailyNoteChange,
  onSaveCheckIn,
  onOpenWeekTab,
  onNavigateToSetup,
  rescueStatus,
  onPickTinyTask,
  onReviewPlan,
  onRescheduleTaskWithinWeek,
  onRescheduleTaskToNextWeek,
  onSkipNonCoreTask,
  currentLagMetricValue,
  coreIndicators,
  optionalIndicators,
  activePlanCode,
  hasPremiumReviewInsights,
  premiumReviewInsight,
  suggestedNextWeekPlan,
  weeklyForm,
  currentReview,
  onWeeklyFormChange,
  onApplySuggestedPlan,
  onOpenPremiumInsights,
  onSaveWeeklyReview,
  onPrepareReviewEdit,
  onResetReviewForm,
  onApplyNextWeekHandoff,
  onOpenTodayTab,
  nextWeekRecommendation,
  weeklyReviewViewModels,
  showFullProgress,
  setShowFullProgress,
  averageScore,
  reviewDoneCount,
  milestoneItems,
  hasAdvancedAnalytics,
  executionHeatmap,
  weeklyTrend,
  tacticBreakdown,
  executionInsights,
  navigate,
  backendConnectionStatus,
  activeEntitlementKeys,
  billingProviderStatus,
  lastEntitlementSyncSnapshot,
  lastRestoreAccessSnapshot,
  lastBackendHydrationResult,
  appPreferences,
  funnelSteps,
  monetizationSteps,
  browserNotificationStatus,
  lastSyncSnapshot,
  pendingOutboxCount,
  archivedOutboxCount,
  eventCount,
  activeReminders,
  recentOutboxItems,
  isSyncingEntitlements,
  isRestoringPlanAccess,
  isHydratingBackendPlans,
  isResolvingBackendPlanConflicts,
  mutationQueueSyncStatus,
  handleReviewDayChange,
  handleReminderTimeChange,
  handleLoadPreferenceChange,
  handleStatusChange,
  handleTacticPriorityChange,
  handleTacticTypeChange,
  handleTimeBlocksChange,
  handlePreferenceToggle,
  handleArchivePendingOutbox,
  handleRestoreArchivedOutbox,
  handleOpenReminder,
  handleExportLocalData,
  handleExportCloudWorkspace,
  handleDeleteCloudWorkspace,
  handleBrowserNotificationToggle,
  handleRunOutboxSync,
  handleOutboxItemToggle,
  handleClearEventLog,
  handleClearArchivedOutbox,
  setIsClearLocalDialogOpen,
  handleDeleteAllData,
  setIsDeleteDataDialogOpen,
  setIsResetDialogOpen,
  handleOpenUpgradeDialog,
  handleSyncEntitlements,
  handleRestorePlanAccess,
  handleHydrateBackendPlans,
  handleRunMutationQueueSync,
  handleKeepLocalPlanForConflicts,
  handleUseBackendPlanForConflicts,
  handleUseCloudVersion,
  handleOpenBillingPortal,
}: TwelveWeekSystemTabsProps) {
  const planHasNoTasks = system.taskInstances.length === 0;
  const planHasNoLeadMetrics = system.leadIndicators.length === 0;

  const showTodayDot = overdueOpenCount > 0;
  const showWeekDot = reviewDueToday;

  return (
    <>
      <nav id="twelve-week-tabs-nav" aria-label="Điều hướng hệ 12 tuần">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="block min-w-0">
          <TabsList
            aria-label="Điều hướng hệ 12 tuần"
            className="flex h-auto w-full justify-start gap-0 rounded-none border-0 border-b border-app-line bg-transparent p-0 sm:gap-7"
          >
            {TWELVE_WEEK_SECTION_TABS.map(({ value, label }) => {
              const hasDot = (value === "today" && showTodayDot) || (value === "week" && showWeekDot);
              return (
                <TabsTrigger
                  key={value}
                  data-tour-id={`twelve-week-tab-${value}`}
                  id={`${tabPanelId}-${value}-tab`}
                  value={value}
                  aria-controls={tabPanelId}
                  aria-label={`Mở tab ${label}`}
                  className="relative -mb-px flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-none border-0 border-b-[3px] border-transparent bg-transparent px-1 py-2.5 text-[15px] font-semibold text-app-ink-muted shadow-none transition-colors duration-150 hover:text-app-ink data-[state=active]:border-app-accent data-[state=active]:bg-transparent data-[state=active]:text-app-accent data-[state=active]:shadow-none sm:flex-none sm:px-0.5 sm:text-[16px]"
                >
                  <span className="truncate">{label}</span>
                  {hasDot ? (
                    <span
                      aria-hidden="true"
                      className="inline-flex size-1.5 shrink-0 rounded-full bg-app-status-warning"
                    />
                  ) : null}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </nav>

      <div data-testid="twelve-week-notice-slot" className="min-w-0 empty:hidden" aria-live="polite">
        {noticeSlot}
      </div>

      {/* Main content sections */}
      <div
        className="min-w-0 space-y-5"
        role="tabpanel"
        id={tabPanelId}
        aria-labelledby={`${tabPanelId}-${activeTab}-tab`}
      >
        {isCycleReviewMode && activeTab !== "settings" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <CycleReviewPanel
              goal={activeGoal}
              system={system}
              onSaveCycleReview={handleSaveCycleReview}
              onStartNewCycle={handleStartNewCycle}
              onOpenSettings={() => handleTabChange("settings")}
              aspirationalVisionSummary={aspirationalVisionSummary ?? undefined}
            />
          </motion.div>
        )}

        {/* TODAY SECTION */}
        {!isCycleReviewMode && activeTab === "today" && (
          <TabErrorBoundary fallbackTitle="Tab Hôm nay gặp lỗi">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <TaskBoard
                system={system}
                currentWeek={currentWeek}
                currentWeekRange={currentWeekRange}
                currentPlanFocus={currentPlanFocus ?? ""}
                reviewDueToday={reviewDueToday}
                suppressReviewDueBanner={suppressTodayReviewDueBanner}
                reviewStatusLabel={reviewStatusLabel}
                currentWeekScoreValue={currentWeekScoreValue}
                weekCompletion={weekCompletion}
                coreTacticCount={coreTacticCount}
                optionalTacticCount={optionalTacticCount}
                missedTasks={missedTasks}
                todayQueue={todayQueue}
                currentWeekTasksCount={currentWeekOpenTasks.length}
                todayDateKey={todayDateKey}
                todayCompletedCount={todayCompletedCount}
                todayRemainingCount={todayRemainingCount}
                overdueOpenCount={overdueOpenCount}
                optionalOpenThisWeekCount={optionalOpenThisWeekCount}
                hasPlanTasks={!planHasNoTasks}
                hasLeadMetrics={!planHasNoLeadMetrics}
                firstPriorityTask={firstPriorityTask}
                secondaryTodayTasks={secondaryTodayTasks}
                hasSmartRescue={hasSmartRescue}
                rescuePlanSummary={rescuePlanSummary}
                dailyMood={dailyMood}
                dailyNote={dailyNote}
                latestCheckIn={latestCheckIn}
                onReentry={onReentry}
                onApplyRecommendedReentry={onApplyRecommendedReentry}
                onOpenSmartRescue={onOpenSmartRescue}
                onToggleTask={onToggleTask}
                onDailyMoodChange={onDailyMoodChange}
                onDailyNoteChange={onDailyNoteChange}
                onSaveCheckIn={onSaveCheckIn}
                onOpenWeekTab={onOpenWeekTab}
                onNavigateToSetup={onNavigateToSetup}
                rescueStatus={rescueStatus}
                onPickTinyTask={onPickTinyTask}
                onReviewPlan={onReviewPlan}
                onRescheduleTaskWithinWeek={onRescheduleTaskWithinWeek}
                onRescheduleTaskToNextWeek={onRescheduleTaskToNextWeek}
                onSkipNonCoreTask={onSkipNonCoreTask}
              />
            </motion.div>
          </TabErrorBoundary>
        )}

        {/* WEEK SECTION */}
        {!isCycleReviewMode && activeTab === "week" && (
          <TabErrorBoundary
            fallbackTitle="Tab Tuần gặp lỗi"
            secondaryAction={{ label: "Quay về Hôm nay", onClick: () => setActiveTab("today") }}
          >
            <Suspense
              fallback={
                <TwelveWeekTabFallback
                  title="Đang mở tab Tuần"
                  description="Phần đánh giá tuần và gợi ý cho tuần sau sẽ hiện ra ngay sau khi tải xong."
                />
              }
            >
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                <WeeklyReview
                  system={system}
                  currentWeekNumber={currentWeek}
                  currentWeekRange={currentWeekRange}
                  currentPlanFocus={currentPlanFocus ?? ""}
                  currentPlanMilestone={currentPlanMilestone ?? ""}
                  reviewDueToday={reviewDueToday}
                  reviewStatusLabel={reviewStatusLabel}
                  currentScoreValue={currentWeekScoreValue}
                  weekCompletion={weekCompletion}
                  currentLagMetricValue={currentLagMetricValue}
                  coreIndicators={coreIndicators}
                  optionalIndicators={optionalIndicators}
                  currentPlanCode={activePlanCode}
                  hasPremiumInsights={hasPremiumReviewInsights}
                  premiumInsight={premiumReviewInsight}
                  suggestedNextWeekPlan={suggestedNextWeekPlan}
                  weeklyForm={weeklyForm}
                  currentReview={currentReview}
                  onWeeklyFormChange={onWeeklyFormChange}
                  onApplySuggestedPlan={onApplySuggestedPlan}
                  onOpenPremiumInsights={onOpenPremiumInsights}
                  onSaveWeeklyReview={onSaveWeeklyReview}
                  onPrepareReviewEdit={onPrepareReviewEdit}
                  onResetReviewForm={onResetReviewForm}
                  onApplyNextWeekHandoff={onApplyNextWeekHandoff}
                  onOpenTodayTab={onOpenTodayTab}
                  rescueStatus={rescueStatus}
                  onPickTinyTask={onPickTinyTask}
                  onReducePlan={onApplySuggestedPlan}
                  nextWeekRecommendation={nextWeekRecommendation}
                  weeklyReviewViewModels={weeklyReviewViewModels}
                />
              </motion.div>
            </Suspense>
          </TabErrorBoundary>
        )}

        {/* PROGRESS SECTION */}
        {!isCycleReviewMode && activeTab === "progress" && (
          <TabErrorBoundary
            fallbackTitle="Tab Tiến độ gặp lỗi"
            secondaryAction={{ label: "Quay về Hôm nay", onClick: () => setActiveTab("today") }}
          >
            <Suspense
              fallback={
                <TwelveWeekTabFallback
                  title="Đang mở tab Tiến độ"
                  description="Bảng điểm và cột mốc của chu kỳ đang được chuẩn bị cho bạn."
                />
              }
            >
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                {!showFullProgress ? (
                  <ProgressSummaryCard
                    system={system}
                    currentWeek={currentWeek}
                    currentWeekRange={currentWeekRange}
                    currentWeekScoreValue={currentWeekScoreValue}
                    averageScore={averageScore}
                    reviewDoneCount={reviewDoneCount}
                    weekCompletion={weekCompletion}
                    reviewDueToday={reviewDueToday}
                    hasAdvancedAnalytics={hasAdvancedAnalytics}
                    executionHeatmap={executionHeatmap}
                    onOpenTodayTab={() => setActiveTab("today")}
                    onOpenWeekTab={() => setActiveTab("week")}
                    onOpenSettingsTab={() => setActiveTab("settings")}
                    onOpenCycleReview={() => setActiveTab("progress")}
                    onOpenUpgradeAnalytics={() => handleOpenUpgradeDialog("plan", "PLUS")}
                    onNavigateToSetup={onNavigateToSetup}
                    onViewFull={() => setShowFullProgress(true)}
                  />
                ) : (
                  <>
                    <div className="mb-4 flex justify-end">
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-app-line bg-app-surface px-4 py-2 text-sm font-semibold text-app-ink transition-colors duration-150 hover:bg-app-bg"
                        onClick={() => setShowFullProgress(false)}
                      >
                        Quay lại tóm tắt
                      </button>
                    </div>
                    <PlanOverview
                      system={system}
                      goalTitle={activeGoal.title}
                      currentWeek={currentWeek}
                      currentWeekRange={currentWeekRange}
                      currentWeekScoreValue={currentWeekScoreValue}
                      averageScore={averageScore}
                      reviewDoneCount={reviewDoneCount}
                      weekCompletion={weekCompletion}
                      milestoneItems={milestoneItems}
                      hasAdvancedAnalytics={hasAdvancedAnalytics}
                      executionHeatmap={executionHeatmap}
                      weeklyTrend={weeklyTrend}
                      tacticBreakdown={tacticBreakdown}
                      reviewDueToday={reviewDueToday}
                      onRenameGoal={handleRenameActiveGoal}
                      onOpenTodayTab={() => setActiveTab("today")}
                      onOpenWeekTab={() => setActiveTab("week")}
                      onOpenSettingsTab={() => setActiveTab("settings")}
                      onOpenCycleReview={() => setActiveTab("progress")}
                      onNavigateToSetup={onNavigateToSetup}
                      executionInsights={executionInsights}
                    />
                  </>
                )}
              </motion.div>
            </Suspense>
          </TabErrorBoundary>
        )}

        {/* SETTINGS SECTION */}
        {activeTab === "settings" && (
          <TabErrorBoundary
            fallbackTitle="Tab Cài đặt chu kỳ gặp lỗi"
            secondaryAction={{ label: "Quay về Hôm nay", onClick: () => setActiveTab("today") }}
          >
            <Suspense
              fallback={
                <TwelveWeekTabFallback
                  title="Đang mở cài đặt chu kỳ"
                  description="Phần chỉnh nhịp chu kỳ, dữ liệu trên thiết bị và quyền gói đang được tải."
                />
              }
            >
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                <WeekEditor
                  system={system}
                  activeGoalId={activeGoal.id}
                  backendConnectionStatus={backendConnectionStatus}
                  currentPlanCode={activePlanCode}
                  entitlementKeys={activeEntitlementKeys}
                  billingProviderStatus={billingProviderStatus}
                  lastEntitlementSyncSnapshot={lastEntitlementSyncSnapshot}
                  lastRestoreAccessSnapshot={lastRestoreAccessSnapshot}
                  lastBackendHydrationResult={lastBackendHydrationResult}
                  appPreferences={appPreferences}
                  funnelSteps={funnelSteps}
                  monetizationSteps={monetizationSteps}
                  browserNotificationStatus={browserNotificationStatus}
                  lastSyncSnapshot={lastSyncSnapshot}
                  pendingOutboxCount={pendingOutboxCount}
                  archivedOutboxCount={archivedOutboxCount}
                  eventCount={eventCount}
                  activeReminders={activeReminders}
                  recentOutboxItems={recentOutboxItems}
                  isSyncingEntitlements={isSyncingEntitlements}
                  isRestoringPlanAccess={isRestoringPlanAccess}
                  isHydratingBackendPlans={isHydratingBackendPlans}
                  isResolvingBackendPlanConflicts={isResolvingBackendPlanConflicts}
                  mutationQueueSyncStatus={mutationQueueSyncStatus}
                  onReviewDayChange={handleReviewDayChange}
                  onReminderTimeChange={handleReminderTimeChange}
                  onLoadPreferenceChange={handleLoadPreferenceChange}
                  onStatusChange={handleStatusChange}
                  onTacticPriorityChange={handleTacticPriorityChange}
                  onTacticTypeChange={handleTacticTypeChange}
                  onTimeBlocksChange={handleTimeBlocksChange}
                  onPreferenceToggle={handlePreferenceToggle}
                  onArchivePendingOutbox={handleArchivePendingOutbox}
                  onRestoreArchivedOutbox={handleRestoreArchivedOutbox}
                  onOpenReminder={handleOpenReminder}
                  onExportLocalData={handleExportLocalData}
                  onExportCloudWorkspace={handleExportCloudWorkspace}
                  onDeleteCloudWorkspace={handleDeleteCloudWorkspace}
                  onBrowserNotificationToggle={handleBrowserNotificationToggle}
                  onRunOutboxSync={handleRunOutboxSync}
                  onOutboxItemToggle={handleOutboxItemToggle}
                  onClearEventLog={handleClearEventLog}
                  onClearArchivedOutbox={handleClearArchivedOutbox}
                  onOpenClearLocalDialog={() => setIsClearLocalDialogOpen(true)}
                  onDeleteAllData={handleDeleteAllData}
                  onOpenDeleteDataDialog={() => setIsDeleteDataDialogOpen(true)}
                  onOpenResetDialog={() => setIsResetDialogOpen(true)}
                  onOpenUpgradePlan={(planCode) => handleOpenUpgradeDialog("plan", planCode)}
                  onSyncEntitlements={handleSyncEntitlements}
                  onRestorePlanAccess={handleRestorePlanAccess}
                  onHydrateBackendPlans={handleHydrateBackendPlans}
                  onRunMutationQueueSync={handleRunMutationQueueSync}
                  onKeepLocalPlanForConflicts={handleKeepLocalPlanForConflicts}
                  onUseBackendPlanForConflicts={handleUseBackendPlanForConflicts}
                  onUseCloudVersion={handleUseCloudVersion}
                  onOpenBillingPortal={handleOpenBillingPortal}
                  onNavigateGoals={() => navigate("/goals")}
                  onNavigateJournal={() => navigate("/journal")}
                  onNavigateSetup={() => navigate("/life-insight")}
                  onNavigateSettings={() => navigate("/settings")}
                />
              </motion.div>
            </Suspense>
          </TabErrorBoundary>
        )}
      </div>
    </>
  );
}
