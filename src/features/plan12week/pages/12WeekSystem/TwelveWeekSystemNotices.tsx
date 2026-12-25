import type { NavigateFunction } from "react-router";
import {
  trackRescueActionTaken,
  trackRescueTriggerDismissed,
  trackRescueTriggerFired,
} from "@/app/utils/monetization-analytics";
import type { PricingPlanCode, RescueTrigger } from "@/app/utils/storage-types";
import type { PremiumFeatureContext } from "@/app/utils/twelve-week-premium/types";
import { dismissRescueTrigger } from "@/app/utils/twelve-week-system-ui";
import { TwelveWeekDashboardNotice, TwelveWeekRescueTriggerBanner } from "./components";

interface TwelveWeekSystemNoticesProps {
  // Navigation & Page routing
  navigate: NavigateFunction;
  handleTabChange: (tab: string) => void;
  setActiveTab: (tab: string) => void;
  activePlanCode: PricingPlanCode;

  // Weekly Review Notice
  shouldShowWeeklyReviewBanner: boolean;
  handleSnoozeWeeklyReview: () => void;

  // Incomplete Plan Notice
  hasIncompletePlanStructure: boolean;
  planHasNoLeadMetrics: boolean;
  planHasNoTasks: boolean;

  // Backend Sync Issue Notice
  hasBackendSyncIssue: boolean;
  backendSyncIssueMessage: string | null;
  isBackendSyncing: boolean;
  handleRunOutboxSync: () => void;

  // Rescue Trigger Banner
  activeTriggers: RescueTrigger[];
  dismissedTriggerKind: string | null;
  setDismissedTriggerKind: (kind: string | null) => void;
  handleOpenUpgradeDialog: (context: PremiumFeatureContext, planCode: Exclude<PricingPlanCode, "FREE">) => void;
  /** Suppress slow-pace rescue banner when inline "Cứu nhịp nhẹ" is already visible on the Today tab. */
  hideSlowPaceRescueBanner?: boolean;
}

export function TwelveWeekSystemNotices({
  navigate,
  handleTabChange,
  setActiveTab,
  activePlanCode,

  shouldShowWeeklyReviewBanner,
  handleSnoozeWeeklyReview,

  hasIncompletePlanStructure,
  planHasNoLeadMetrics,
  planHasNoTasks,

  hasBackendSyncIssue,
  backendSyncIssueMessage,
  isBackendSyncing,
  handleRunOutboxSync,

  activeTriggers,
  dismissedTriggerKind,
  setDismissedTriggerKind,
  handleOpenUpgradeDialog,
  hideSlowPaceRescueBanner = false,
}: TwelveWeekSystemNoticesProps) {
  const activeTrigger =
    activeTriggers
      .filter((trigger) => trigger.kind !== dismissedTriggerKind)
      .filter((trigger) => !(hideSlowPaceRescueBanner && trigger.kind !== "trial_ending"))[0] ?? null;
  const visibleNoticeKind = hasBackendSyncIssue
    ? "sync"
    : shouldShowWeeklyReviewBanner
      ? "review"
      : hasIncompletePlanStructure
        ? "plan"
        : activeTrigger
          ? "rescue"
          : null;

  if (visibleNoticeKind === null) {
    return null;
  }

  return (
    <div>
      {visibleNoticeKind === "review" && (
        <TwelveWeekDashboardNotice
          tone="warning"
          title="Đến lúc chốt review tuần"
          description="Hãy đúc kết bài học thực thi và kết quả tuần này trước khi sang tuần mới."
        >
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-control)] bg-app-status-warning px-4 py-2 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-app-status-warning/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-warning/40 dark:text-[var(--app-ink-on-accent)] sm:w-auto"
            onClick={() => handleTabChange("week")}
          >
            Mở review tuần
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors duration-150 hover:bg-app-bg-subtle active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:w-auto"
            onClick={handleSnoozeWeeklyReview}
          >
            Nhắc lại sau 24h
          </button>
        </TwelveWeekDashboardNotice>
      )}

      {visibleNoticeKind === "plan" && (
        <TwelveWeekDashboardNotice
          tone="warning"
          title="Chu kỳ chưa đầy đủ cấu trúc"
          description={
            planHasNoLeadMetrics
              ? "Chưa có hành động lặp lại (Lead Indicators) để tạo việc mỗi tuần. Hãy cấu hình lại chu kỳ."
              : planHasNoTasks
                ? "Đã có hành động lặp lại nhưng chưa có công việc cụ thể. Hãy kiểm tra lại chu kỳ."
                : "Chỉ số kết quả chính (Lag Metric) đang trống. Hãy bổ sung để đo lường tiến độ."
          }
        >
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-control)] bg-app-status-warning px-4 py-2 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-app-status-warning/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-warning/40 dark:text-[var(--app-ink-on-accent)] sm:w-auto"
            onClick={() => navigate("/life-insight")}
          >
            Thiết lập lại chu kỳ
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors duration-150 hover:bg-app-bg-subtle active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:w-auto"
            onClick={() => handleTabChange("settings")}
          >
            Mở cài đặt
          </button>
        </TwelveWeekDashboardNotice>
      )}

      {visibleNoticeKind === "sync" && (
        <TwelveWeekDashboardNotice
          tone="error"
          title="Chưa sao lưu được dữ liệu đám mây"
          description={`Lỗi: ${backendSyncIssueMessage || "Mất kết nối mạng"}. Tiến trình đang được lưu an toàn trên máy.`}
        >
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-control)] bg-app-status-error px-4 py-2 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-app-status-error/90 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-error/40 dark:text-[var(--app-ink-on-accent)] sm:w-auto"
            disabled={isBackendSyncing}
            onClick={handleRunOutboxSync}
          >
            {isBackendSyncing ? "Đang sao lưu..." : "Thử lại"}
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors duration-150 hover:bg-app-bg-subtle active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:w-auto"
            onClick={() => handleTabChange("settings")}
          >
            Xem trạng thái sync
          </button>
        </TwelveWeekDashboardNotice>
      )}

      {visibleNoticeKind === "rescue" ? (
        <TwelveWeekRescueTriggerBanner
          trigger={activeTrigger}
          onTriggerFired={(trigger) => {
            trackRescueTriggerFired({
              kind: trigger.kind,
              severity: trigger.severity,
              currentPlan: activePlanCode,
            });
          }}
          onActionTaken={(trigger, action) => {
            trackRescueActionTaken({
              kind: trigger.kind,
              action,
              currentPlan: activePlanCode,
            });
          }}
          onOpenUpgrade={() => handleOpenUpgradeDialog("plan", "PLUS")}
          onOpenToday={() => setActiveTab("today")}
          onDismiss={(kind) => {
            dismissRescueTrigger(kind);
            trackRescueTriggerDismissed({ kind, currentPlan: activePlanCode });
            setDismissedTriggerKind(kind);
          }}
        />
      ) : null}
    </div>
  );
}
