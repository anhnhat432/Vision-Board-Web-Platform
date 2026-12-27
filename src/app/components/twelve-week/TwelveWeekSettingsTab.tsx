import { ChevronDown, ChevronRight, Info } from "lucide-react";
import { FeedbackDialog } from "../FeedbackDialog";
import { TwelveWeekCycleSettingsPanel } from "./TwelveWeekCycleSettingsPanel";
import {
  TwelveWeekDangerZone,
  TwelveWeekDataSafety,
  TwelveWeekExecutionPreferences,
  TwelveWeekQuickShortcuts,
  TwelveWeekRemindersSettings,
} from "./TwelveWeekDeviceDetailsSection";
import { TwelveWeekLocalStatusSection } from "./TwelveWeekLocalStatusSection";
import { TwelveWeekPlanAccessSection } from "./TwelveWeekPlanAccessSection";
import type { TwelveWeekSettingsTabProps } from "./TwelveWeekSettingsShared";
import { WeeklyTimeBlocksPanel } from "./WeeklyTimeBlocksPanel";

export function TwelveWeekSettingsTab(props: TwelveWeekSettingsTabProps) {
  return (
    <div className="min-w-0 space-y-6 pb-10 pt-1">
      <div className="grid min-w-0 gap-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Left column: Cycle cadence, lead indicator order, weekly time blocks */}
        <section aria-labelledby="cycle-settings-heading" className="min-w-0 space-y-7">
          <h2 id="cycle-settings-heading" className="sr-only">
            Chu kỳ
          </h2>

          <TwelveWeekCycleSettingsPanel
            system={props.system}
            onReviewDayChange={props.onReviewDayChange}
            onReminderTimeChange={props.onReminderTimeChange}
            onLoadPreferenceChange={props.onLoadPreferenceChange}
            onStatusChange={props.onStatusChange}
            onTacticPriorityChange={props.onTacticPriorityChange}
            onTacticTypeChange={props.onTacticTypeChange}
          />

          <WeeklyTimeBlocksPanel value={props.system.weeklyTimeBlocks ?? []} onChange={props.onTimeBlocksChange} />
        </section>

        {/* Right column: Plan card, Reminders, This cycle actions, Settings note */}
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="sync-settings-heading" className="min-w-0 space-y-6">
            <h2 id="sync-settings-heading" className="sr-only">
              Nhắc nhở và đồng bộ
            </h2>

            <TwelveWeekPlanAccessSection
              currentPlanCode={props.currentPlanCode}
              entitlementKeys={props.entitlementKeys}
              billingProviderStatus={props.billingProviderStatus}
              lastEntitlementSyncSnapshot={props.lastEntitlementSyncSnapshot}
              lastRestoreAccessSnapshot={props.lastRestoreAccessSnapshot}
              isSyncingEntitlements={props.isSyncingEntitlements}
              isRestoringPlanAccess={props.isRestoringPlanAccess}
              onOpenUpgradePlan={props.onOpenUpgradePlan}
              onSyncEntitlements={props.onSyncEntitlements}
              onRestorePlanAccess={props.onRestorePlanAccess}
              onOpenBillingPortal={props.onOpenBillingPortal}
            />

            <div className="space-y-3">
              <h3 className="font-serif text-[20px] font-bold text-app-ink">Nhắc việc</h3>
              <TwelveWeekRemindersSettings
                appPreferences={props.appPreferences}
                browserNotificationStatus={props.browserNotificationStatus}
                onPreferenceToggle={props.onPreferenceToggle}
                onBrowserNotificationToggle={props.onBrowserNotificationToggle}
                activeReminders={props.activeReminders}
                onOpenReminder={props.onOpenReminder}
              />
            </div>

            <details className="group rounded-card border border-app-line bg-app-surface">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[14px] font-semibold text-app-ink">
                <span>Trạng thái đồng bộ &amp; tùy chọn thiết bị</span>
                <ChevronDown
                  className="size-4 shrink-0 text-app-ink-muted transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="space-y-5 border-t border-app-line p-4">
                <TwelveWeekLocalStatusSection
                  activeGoalId={props.activeGoalId}
                  appPreferences={props.appPreferences}
                  backendConnectionStatus={props.backendConnectionStatus}
                  isHydratingBackendPlans={props.isHydratingBackendPlans}
                  isResolvingBackendPlanConflicts={props.isResolvingBackendPlanConflicts}
                  lastBackendHydrationResult={props.lastBackendHydrationResult}
                  mutationQueueSyncStatus={props.mutationQueueSyncStatus}
                  onExportLocalData={props.onExportLocalData}
                  onExportCloudWorkspace={props.onExportCloudWorkspace}
                  onHydrateBackendPlans={props.onHydrateBackendPlans}
                  onRunMutationQueueSync={props.onRunMutationQueueSync}
                  onKeepLocalPlanForConflicts={props.onKeepLocalPlanForConflicts}
                  onUseBackendPlanForConflicts={props.onUseBackendPlanForConflicts}
                  onUseCloudVersion={props.onUseCloudVersion}
                  pendingOutboxCount={props.pendingOutboxCount}
                />

                <TwelveWeekExecutionPreferences
                  appPreferences={props.appPreferences}
                  funnelSteps={props.funnelSteps}
                  monetizationSteps={props.monetizationSteps}
                  onPreferenceToggle={props.onPreferenceToggle}
                />
              </div>
            </details>
          </section>

          <section aria-labelledby="danger-settings-heading" className="min-w-0 space-y-5">
            <h2 id="danger-settings-heading" className="sr-only">
              Dữ liệu và nguy hiểm
            </h2>

            <div className="space-y-3">
              <h3 className="font-serif text-[20px] font-bold text-app-ink">Chu kỳ này</h3>
              <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
                <button
                  type="button"
                  aria-label="Làm mới chu kỳ"
                  onClick={props.onOpenResetDialog}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-app-ink">Làm mới chu kỳ</p>
                    <p className="mt-0.5 text-[13px] text-app-ink-muted">
                      Về tuần 1, giữ mục tiêu và việc, xóa tiến độ
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={props.onNavigateSetup}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40"
                >
                  <span className="text-[15px] font-semibold text-app-ink">Tạo chu kỳ mới</span>
                  <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-card bg-app-accent-soft/75 px-4 py-3.5 text-[14px] leading-relaxed text-app-ink">
              <Info className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <p>
                Sao lưu, tải và xóa dữ liệu nằm trong{" "}
                {props.onNavigateSettings ? (
                  <button
                    type="button"
                    onClick={props.onNavigateSettings}
                    className="font-semibold text-app-accent underline-offset-2 hover:underline"
                  >
                    Cài đặt
                  </button>
                ) : (
                  <a href="/settings" className="font-semibold text-app-accent underline-offset-2 hover:underline">
                    Cài đặt
                  </a>
                )}{" "}
                chung.
              </p>
            </div>

            <details className="group rounded-card border border-app-line bg-app-surface">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[14px] font-semibold text-app-ink">
                <span>Sao lưu, dữ liệu &amp; vùng nguy hiểm</span>
                <ChevronDown
                  className="size-4 shrink-0 text-app-ink-muted transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="space-y-5 border-t border-app-line p-4">
                <TwelveWeekDataSafety
                  onExportLocalData={props.onExportLocalData}
                  backendConnectionStatus={props.backendConnectionStatus}
                  eventCount={props.eventCount}
                  onClearEventLog={props.onClearEventLog}
                  pendingOutboxCount={props.pendingOutboxCount}
                  archivedOutboxCount={props.archivedOutboxCount}
                  lastSyncSnapshot={props.lastSyncSnapshot}
                  onRunOutboxSync={props.onRunOutboxSync}
                  onArchivePendingOutbox={props.onArchivePendingOutbox}
                  onRestoreArchivedOutbox={props.onRestoreArchivedOutbox}
                  onClearArchivedOutbox={props.onClearArchivedOutbox}
                  recentOutboxItems={props.recentOutboxItems}
                  onOutboxItemToggle={props.onOutboxItemToggle}
                />

                <TwelveWeekDangerZone
                  backendConnectionStatus={props.backendConnectionStatus}
                  onOpenResetDialog={props.onOpenResetDialog}
                  onOpenClearLocalDialog={props.onOpenClearLocalDialog}
                  onOpenDeleteDataDialog={props.onOpenDeleteDataDialog}
                  onDeleteCloudWorkspace={props.onDeleteCloudWorkspace}
                />

                <div className="space-y-3 border-t border-app-line pt-4">
                  <TwelveWeekQuickShortcuts
                    onNavigateGoals={props.onNavigateGoals}
                    onNavigateJournal={props.onNavigateJournal}
                    onNavigateSetup={props.onNavigateSetup}
                  />
                  <FeedbackDialog
                    source="settings"
                    context="12_week_settings"
                    triggerLabel="Góp ý"
                    triggerClassName="min-h-10 w-full rounded-control border-app-line bg-app-surface px-4 text-[14px] font-semibold text-app-ink hover:bg-app-bg-subtle"
                  />
                </div>
              </div>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}
