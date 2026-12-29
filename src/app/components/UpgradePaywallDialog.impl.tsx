import { Check, LockKeyhole, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/apiClient";
import * as appMode from "../utils/app-mode";
import { PLUS_MONTHLY_PRICE_VND, PLUS_PRICE_CYCLE_LABEL } from "../utils/billing-pricing";
import { logBillingUiError, toastBillingNetworkError } from "../utils/billing-ui-monitoring";
import { trackPaywallCtaClicked, trackPaywallViewed } from "../utils/monetization-analytics";
import { getBillingProviderStatus } from "../utils/production";
import { BILLING_SUPPORT_EMAIL } from "../utils/production/env";
import { REFUND_POLICY_CONFIG } from "../utils/refund-policy-config";
import type { PricingPlanCode } from "../utils/storage-types";
import { getPaywallCopy, PLAN_DEFINITIONS } from "../utils/twelve-week-premium";
import { MamArtwork } from "./shared/MascotArtwork";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import type { UpgradePaywallDialogProps } from "./UpgradePaywallDialog.utils";

interface SaleEventInfo {
  name: string;
  discountPercent?: number;
  discountValue?: number;
  discountType?: "percentage" | "fixed";
  discountAmount?: number;
  finalAmount?: number;
}

const { refundWindowDays, refundMaxUsedPercent } = REFUND_POLICY_CONFIG;

function formatCompactVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function getNumberField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function getPaidCheckoutDisabledSafe(): boolean {
  try {
    return appMode.isPaidCheckoutDisabled();
  } catch {
    return false;
  }
}

export function UpgradePaywallDialog({
  open,
  onOpenChange,
  context,
  currentPlan,
  goalId,
  title,
  description,
  recommendedPlan,
  source = "paywall_dialog",
}: UpgradePaywallDialogProps) {
  const navigate = useNavigate();
  const dialogTitleRef = useRef<HTMLHeadingElement>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const paywallCopy = useMemo(() => getPaywallCopy(context), [context]);
  const billingProviderStatus = useMemo(() => getBillingProviderStatus(), []);
  const billingDebugUi = appMode.shouldShowBillingDebugUi();
  const paidCheckoutDisabled = getPaidCheckoutDisabledSafe();
  const providerLabel = paidCheckoutDisabled
    ? "cổng thanh toán mới"
    : billingProviderStatus.providerLabel || "nhà cung cấp thanh toán";
  const [saleEvent, setSaleEvent] = useState<SaleEventInfo | null>(null);

  const plusPlan = useMemo(
    () => PLAN_DEFINITIONS.find((plan) => plan.code === "PLUS") ?? PLAN_DEFINITIONS[PLAN_DEFINITIONS.length - 1],
    [],
  );

  const baseAmount = PLUS_MONTHLY_PRICE_VND;
  const saleFinalAmount =
    saleEvent?.finalAmount ??
    (saleEvent?.discountPercent
      ? Math.round((baseAmount * (100 - saleEvent.discountPercent)) / 100)
      : saleEvent?.discountValue
        ? Math.max(baseAmount - saleEvent.discountValue, 1000)
        : undefined);
  const displayAmount = saleFinalAmount ?? baseAmount;
  const hasActiveSale = saleEvent !== null && saleFinalAmount !== undefined && saleFinalAmount < baseAmount;
  const plusPriceAmountLabel = formatCompactVnd(displayAmount);
  const plusPriceLabel = `${formatCompactVnd(displayAmount)} / ${PLUS_PRICE_CYCLE_LABEL}`;
  const isCurrentPlus = currentPlan === "PLUS" || currentPlan === "PRO";

  const fetchSaleEvent = useCallback(() => {
    const params = new URLSearchParams({
      purpose: "plus_subscription",
      amount: String(PLUS_MONTHLY_PRICE_VND),
    });
    apiClient
      .get<{ active: boolean } & Record<string, unknown>>(`/billing/active-sale-event?${params.toString()}`)
      .then((data) => {
        if (data?.active) {
          const discountType =
            data.discountType === "percentage" || data.discountType === "fixed" ? data.discountType : undefined;
          setSaleEvent({
            name: typeof data.name === "string" && data.name.trim() ? data.name : "Đang giảm giá",
            discountPercent: discountType === "percentage" ? getNumberField(data.discountValue) : undefined,
            discountValue: discountType === "fixed" ? getNumberField(data.discountValue) : undefined,
            discountType,
            discountAmount: getNumberField(data.discountAmount),
            finalAmount: getNumberField(data.finalAmount),
          });
        } else {
          setSaleEvent(null);
        }
      })
      .catch(() => {
        /* sale event is optional */
      });
  }, []);

  useEffect(() => {
    if (!open) return;
    fetchSaleEvent();
  }, [open, fetchSaleEvent]);

  useEffect(() => {
    if (!open) return;

    trackPaywallViewed({
      goalId,
      context,
      source,
      currentPlan,
      recommendedPlan: recommendedPlan ?? paywallCopy.recommendedPlan,
    });
  }, [context, currentPlan, goalId, open, paywallCopy.recommendedPlan, recommendedPlan, source]);

  const handleUpgrade = async (planCode: Exclude<PricingPlanCode, "FREE">) => {
    if (paidCheckoutDisabled) {
      toast.info(
        "Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh hưởng. Nếu bạn muốn nâng cấp ngay, liên hệ hỗ trợ để mở Plus thủ công.",
      );
      return;
    }
    if (isUpgrading) return;
    setIsUpgrading(true);

    try {
      trackPaywallCtaClicked({
        goalId,
        context,
        source,
        currentPlan,
        recommendedPlan: recommendedPlan ?? paywallCopy.recommendedPlan,
        targetPlan: planCode,
        placement: "paywall_dialog_plan_card",
      });

      navigate("/billing/confirm");
      onOpenChange(false);
    } catch (error: unknown) {
      if (!toastBillingNetworkError(error, { surface: "UpgradePaywallDialog", action: "start_checkout" })) {
        logBillingUiError(error, { surface: "UpgradePaywallDialog", action: "start_checkout" });
      }
    } finally {
      setIsUpgrading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[calc(100dvh-1.5rem)] w-full flex-col gap-0 overflow-hidden border border-app-line bg-app-surface p-0 sm:p-0 shadow-app-lg [&>button[data-slot=dialog-close]]:hidden max-sm:fixed max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[var(--app-radius-card-lg)] sm:max-w-[500px] sm:rounded-[var(--app-radius-card-lg)]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          dialogTitleRef.current?.focus({ preventScroll: true });
        }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-6 sm:px-7 sm:py-7 space-y-5">
          {/* Mascot header matching mockup 61 */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <MamArtwork width={58} className="shrink-0" />
              <span className="rounded-[14px] bg-app-accent-soft px-3.5 py-2 text-[14px] font-medium text-app-ink">
                Gói nào mình cũng đi cùng bạn.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Đóng"
              className="flex size-9 shrink-0 items-center justify-center rounded-control text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <DialogHeader className="space-y-1.5 text-left">
            <DialogTitle
              ref={dialogTitleRef}
              tabIndex={-1}
              className="font-serif text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-app-ink focus:outline-none sm:text-[28px]"
            >
              {title ?? paywallCopy.title}
            </DialogTitle>
            <DialogDescription className="text-[15px] leading-relaxed text-app-ink-muted">
              {description ?? paywallCopy.description}
            </DialogDescription>
          </DialogHeader>

          {/* Real Plus entitlements from PLAN_DEFINITIONS */}
          <ul className="space-y-2.5">
            {plusPlan.highlights.map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-[15px] leading-snug text-app-ink">
                <Check className="mt-0.5 size-5 shrink-0 text-app-accent" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          {/* Real price from config/API — only show strikethrough when an active sale exists */}
          <div className="space-y-1 pt-1">
            {hasActiveSale ? (
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="font-serif text-[32px] font-extrabold leading-none tabular-nums text-app-ink">
                  {formatCompactVnd(displayAmount)}
                </span>
                <span className="text-[14px] text-app-ink-muted">
                  / {PLUS_PRICE_CYCLE_LABEL}, giá thường <s className="tabular-nums">{formatCompactVnd(baseAmount)}</s>
                </span>
              </div>
            ) : (
              <p className="font-serif text-[30px] font-extrabold leading-none tabular-nums text-app-ink">
                {plusPriceLabel}
              </p>
            )}
            <p className="text-[13px] text-app-ink-muted">Thanh toán qua {providerLabel}</p>
          </div>

          {paidCheckoutDisabled ? (
            <div
              role="status"
              data-testid="paid-checkout-disabled-banner"
              className="rounded-control border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] p-4 text-[13px] text-app-ink"
            >
              <p className="flex items-center gap-2 font-semibold">
                <LockKeyhole className="size-4 shrink-0 text-app-status-warning" aria-hidden="true" />
                Thanh toán đang tạm khóa.
              </p>
              <p className="mt-1.5 leading-relaxed text-app-ink-soft">
                Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh
                hưởng. Nếu bạn muốn nâng cấp ngay, liên hệ{" "}
                {BILLING_SUPPORT_EMAIL ? (
                  <a
                    href={`mailto:${BILLING_SUPPORT_EMAIL}`}
                    className="font-semibold text-app-accent underline-offset-4 hover:underline"
                  >
                    {BILLING_SUPPORT_EMAIL}
                  </a>
                ) : (
                  "đội hỗ trợ"
                )}{" "}
                để mở Plus thủ công.
              </p>
            </div>
          ) : null}

          {billingDebugUi ? (
            <div className="rounded-control border border-app-line bg-app-bg-subtle p-3 text-[12px] text-app-ink-muted">
              Chế độ: {billingProviderStatus.mode} · Thanh toán:{" "}
              {billingProviderStatus.checkoutReady ? "Sẵn sàng" : "Dự phòng"}
            </div>
          ) : null}

          {/* Primary & secondary full-width buttons */}
          <div className="flex flex-col gap-2.5 pt-1">
            <Button
              type="button"
              size="lg"
              className="min-h-12 w-full bg-app-accent text-[15px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-50"
              disabled={isUpgrading || paidCheckoutDisabled || isCurrentPlus}
              onClick={() => handleUpgrade("PLUS")}
              data-testid="paywall-upgrade-cta-plus"
            >
              {isCurrentPlus ? "Đang dùng" : paidCheckoutDisabled ? "Tạm khóa thanh toán" : "Tiếp tục thanh toán"}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="min-h-12 w-full text-[15px]"
              onClick={() => onOpenChange(false)}
            >
              Để sau
            </Button>
          </div>

          <p className="text-[13px] leading-relaxed text-app-ink-muted">
            Hoàn tiền trong {refundWindowDays} ngày nếu dùng chưa quá {refundMaxUsedPercent}% chu kỳ. Bạn sẽ thanh toán{" "}
            {plusPriceAmountLabel} qua nhà cung cấp thanh toán.{" "}
            <Link
              to="/billing/faq"
              onClick={() => onOpenChange(false)}
              className="font-semibold text-app-accent underline-offset-4 hover:underline"
            >
              Hỏi đáp thanh toán
            </Link>
            .
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
