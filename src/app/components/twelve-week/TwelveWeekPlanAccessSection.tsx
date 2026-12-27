import { shouldShowBillingDebugUi } from "../../utils/app-mode";
import {
  getBillingActionStatusLabel,
  getBillingProviderModeLabel,
  getBillingReadinessLabel,
} from "../../utils/billing-contract";
import { getUserData } from "../../utils/storage";
import type { BillingProviderMode } from "../../utils/storage-types";
import { getPlanLabel } from "../../utils/twelve-week-premium";
import { formatDateTimeLabel } from "../../utils/twelve-week-system-ui";
import { MamArtwork } from "../shared/MascotArtwork";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import type { TwelveWeekSettingsTabProps } from "./TwelveWeekSettingsShared";

type TwelveWeekPlanAccessSectionProps = Pick<
  TwelveWeekSettingsTabProps,
  | "currentPlanCode"
  | "entitlementKeys"
  | "billingProviderStatus"
  | "lastEntitlementSyncSnapshot"
  | "lastRestoreAccessSnapshot"
  | "isSyncingEntitlements"
  | "isRestoringPlanAccess"
  | "onOpenUpgradePlan"
  | "onSyncEntitlements"
  | "onRestorePlanAccess"
  | "onOpenBillingPortal"
>;

const ENTITLEMENT_ORDER = [
  "premium_templates",
  "premium_review_insights",
  "priority_reminders",
  "advanced_analytics",
] as const;

function getBillingSnapshotTone(
  _mode: BillingProviderMode,
  status: "success" | "local_only" | "not_configured" | "offline" | "error",
) {
  if (status === "success") {
    return "border-app-accent/20 bg-app-accent-soft text-app-accent";
  }
  if (status === "local_only" || status === "offline") {
    return "border-app-status-warning/30 bg-app-status-warning/10 text-app-status-warning";
  }
  if (status === "not_configured") {
    return "border-app-line bg-app-bg text-app-ink-soft";
  }
  return "border-app-status-error/30 bg-app-status-error/10 text-app-status-error";
}

function formatPlanDate(value: string | null | undefined): string {
  if (!value) return "Chưa có";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Không rõ";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function TwelveWeekPlanAccessSection({
  currentPlanCode,
  entitlementKeys,
  billingProviderStatus,
  lastEntitlementSyncSnapshot,
  lastRestoreAccessSnapshot,
  isSyncingEntitlements,
  isRestoringPlanAccess,
  onOpenUpgradePlan,
  onSyncEntitlements,
  onRestorePlanAccess,
  onOpenBillingPortal,
}: TwelveWeekPlanAccessSectionProps) {
  const billingDebugUi = shouldShowBillingDebugUi();
  const unlockedEntitlementCount = ENTITLEMENT_ORDER.filter((key) => entitlementKeys.includes(key)).length;
  const subscription = getUserData().subscription;

  return (
    <div className="space-y-4 rounded-card border border-app-line bg-app-surface p-5">
      <div className="flex items-center gap-3.5">
        <span className="shrink-0">
          <MamArtwork width={56} title="Mầm" />
        </span>
        <div className="min-w-0">
          <h3 className="font-serif text-[20px] font-bold leading-snug text-app-ink">
            Gói {getPlanLabel(currentPlanCode)}
          </h3>
          <p className="mt-0.5 text-[13px] text-app-ink-muted">
            {unlockedEntitlementCount} trên {ENTITLEMENT_ORDER.length} quyền Plus đang mở
          </p>
        </div>
      </div>

      {currentPlanCode === "FREE" ? (
        <Button
          type="button"
          className="min-h-11 w-full bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
          onClick={() => onOpenUpgradePlan("PLUS")}
        >
          Nâng cấp Plus
        </Button>
      ) : (
        <div className="space-y-2">
          <p className="rounded-control border border-app-line bg-app-bg-subtle px-3.5 py-2.5 text-[13px] text-app-ink-soft">
            Gói Plus đang hoạt động
            {subscription?.renewsAt ? ` · Hiệu lực đến ${formatPlanDate(subscription.renewsAt)}` : ""}.
          </p>
          {billingProviderStatus.manageBillingReady ? (
            <Button type="button" variant="outline" className="min-h-10 w-full bg-app-surface" onClick={onOpenBillingPortal}>
              Quản lý thanh toán
            </Button>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={onRestorePlanAccess}
          disabled={isRestoringPlanAccess}
          className="text-[13px] font-medium text-app-ink-muted transition-colors hover:text-app-accent hover:underline disabled:opacity-50"
        >
          {isRestoringPlanAccess ? "Đang khôi phục..." : "Khôi phục quyền đã mua"}
        </button>

        {billingDebugUi ? (
          <button
            type="button"
            onClick={onSyncEntitlements}
            disabled={isSyncingEntitlements}
            className="text-[13px] font-medium text-app-accent hover:underline disabled:opacity-50"
          >
            {isSyncingEntitlements ? "Đang kiểm tra..." : "Kiểm tra quyền thiết bị"}
          </button>
        ) : null}
      </div>

      {billingDebugUi ? (
        <div className="space-y-3 border-t border-app-line pt-3 text-[13px]">
          <div className="rounded-control border border-app-line bg-app-bg-subtle p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-app-ink">Trạng thái cổng thanh toán</p>
              <Badge variant="outline" className="border-app-accent/20 bg-app-accent-soft text-app-accent">
                {getBillingProviderModeLabel(billingProviderStatus.mode)}
              </Badge>
            </div>
            <div className="mt-2 space-y-1 text-app-ink-soft">
              <p>Đơn vị: {billingProviderStatus.providerLabel}</p>
              <p>Thanh toán: {getBillingReadinessLabel(billingProviderStatus.checkoutReady, "Dự phòng thiết bị")}</p>
              <p>Khôi phục: {getBillingReadinessLabel(billingProviderStatus.restoreReady, "Dự phòng thiết bị")}</p>
            </div>
          </div>

          {lastEntitlementSyncSnapshot ? (
            <div
              className={`rounded-control border p-3 ${getBillingSnapshotTone(
                lastEntitlementSyncSnapshot.providerMode,
                lastEntitlementSyncSnapshot.status,
              )}`}
            >
              <p className="font-semibold">
                {getBillingActionStatusLabel(lastEntitlementSyncSnapshot.status)} ·{" "}
                {formatDateTimeLabel(lastEntitlementSyncSnapshot.at)}
              </p>
              <p className="mt-1 opacity-85">{lastEntitlementSyncSnapshot.message}</p>
            </div>
          ) : null}

          {lastRestoreAccessSnapshot ? (
            <div
              className={`rounded-control border p-3 ${getBillingSnapshotTone(
                lastRestoreAccessSnapshot.providerMode,
                lastRestoreAccessSnapshot.status,
              )}`}
            >
              <p className="font-semibold">
                Khôi phục: {getBillingActionStatusLabel(lastRestoreAccessSnapshot.status)}
              </p>
              <p className="mt-1 opacity-85">{lastRestoreAccessSnapshot.message}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
