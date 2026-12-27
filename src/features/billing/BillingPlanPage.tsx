import {
  AlertTriangle,
  Check,
  ChevronRight,
  CreditCard,
  HelpCircle,
  Loader2,
  LockKeyhole,
  Mail,
  RefreshCw,
  Shield,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { MamArtwork, MamSpeechBubble } from "@/app/components/shared/MascotArtwork";
import { apiClient, toAppError } from "@/lib/api/apiClient";
import { useOptionalAuthContext } from "@/lib/auth/AuthContext";
import { ScreenGuide } from "../../app/components/ScreenGuide";
import { SCREEN_GUIDES } from "../../app/components/screen-guides";
import { UpgradePaywallDialog } from "../../app/components/UpgradePaywallDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../app/components/ui/alert-dialog";
import { Badge } from "../../app/components/ui/badge";
import { Button } from "../../app/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../app/components/ui/dialog";
import { Input } from "../../app/components/ui/input";
import { Textarea } from "../../app/components/ui/textarea";
import { usePlanEntitlements } from "../../app/hooks/usePlanEntitlements";
import { useSyncedUserData } from "../../app/hooks/useSyncedUserData";
import { isPaidCheckoutDisabled, isRealMode, shouldShowBillingDebugUi } from "../../app/utils/app-mode";
import { getBillingProviderModeLabel, getBillingReadinessLabel } from "../../app/utils/billing-contract";
import { formatBillingExpiryDate, getBillingExpiryInfo } from "../../app/utils/billing-expiry";
import { getSubscriptionGraceState } from "../../app/utils/billing-grace-period";
import { logBillingUiError, toastBillingNetworkError } from "../../app/utils/billing-ui-monitoring";
import {
  canRequestRefund,
  getEmailVerificationRequiredMessage,
  rememberEmailVerificationReturnPath,
} from "../../app/utils/email-verification-guard";
import { trackPaywallCtaClicked } from "../../app/utils/monetization-analytics";
import {
  getBillingProviderStatus,
  getLastEntitlementSyncSnapshot,
  getLastRestoreAccessSnapshot,
  cancelSubscriptionOnServer,
  openBillingCustomerPortal,
  resolveAppReturnPath,
  restorePlanAccess,
  syncEntitlementsWithProvider,
} from "../../app/utils/production";
import { getUserData } from "../../app/utils/storage";
import type { PricingPlanCode } from "../../app/utils/storage-types";
import {
  getEntitlementLabel,
  getPlanLabel,
  PLAN_DEFINITIONS,
  type PremiumFeatureContext,
} from "../../app/utils/twelve-week-premium";
import {
  BILLING_SUPPORT_EMAIL,
  formatBillingVnd,
  formatPaymentAmount,
  formatPaymentDate,
  getBillingCycleLabel,
  getPaymentStatusClassName,
  getPaymentStatusLabel,
  getRefundStatusLabel,
  getRefundWindowDays,
  isOrderRefundEligible,
} from "./helpers";
import type {
  PaymentHistoryOrder,
  PaymentHistoryRefundRequest,
  RefundFormState,
  RefundRequestResponse,
  ResendReceiptResponse,
} from "./types";
import { useCheckoutReturn } from "./useCheckoutReturn";
import { usePaymentHistory } from "./usePaymentHistory";
import { useCouponValidation, type DiscountInfo } from "./useCouponValidation";
import { PLUS_MONTHLY_PRICE_VND } from "@/app/utils/billing-pricing";

interface SaleEventInfo {
  name: string;
  discountPercent?: number;
  discountValue?: number;
  discountType?: "percentage" | "fixed";
  discountAmount?: number;
  finalAmount?: number;
  endsAt?: string | null;
}

function getNumberField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function getPlusSaleFallbackFinalAmount(saleEvent: SaleEventInfo): number {
  const discountAmount = saleEvent.discountAmount ?? (saleEvent.discountPercent
    ? Math.round(PLUS_MONTHLY_PRICE_VND * saleEvent.discountPercent / 100)
    : saleEvent.discountValue ?? 0);
  return Math.max(PLUS_MONTHLY_PRICE_VND - discountAmount, 1000);
}

function getSaleBadgeLabel(saleEvent: SaleEventInfo): string | null {
  if (saleEvent.discountPercent) return `-${saleEvent.discountPercent}%`;
  if (saleEvent.discountValue) return `-${formatBillingVnd(saleEvent.discountValue)}`;
  if (saleEvent.discountAmount) return `-${formatBillingVnd(saleEvent.discountAmount)}`;
  return null;
}

export function BillingPlan() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const authContext = useOptionalAuthContext();
  const { userData: syncedUserData, reloadUserData } = useSyncedUserData();
  const userData = syncedUserData ?? getUserData();
  const { currentPlanCode, currentPlanDefinition, entitlementKeys, premiumStatusItems } = usePlanEntitlements(userData);
  const realMode = isRealMode();
  const billingReturnUrl = useMemo(
    () => resolveAppReturnPath(searchParams.get("returnTo") ?? "/12-week-system?tab=settings"),
    [searchParams],
  );

  const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);
  const [upgradeContext, setUpgradeContext] = useState<PremiumFeatureContext>("plan");
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [isCancelingSubscription, setIsCancelingSubscription] = useState(false);
  const [cancelSubscriptionMessage, setCancelSubscriptionMessage] = useState<string | null>(null);
  const [showStopUsingConfirm, setShowStopUsingConfirm] = useState(false);
  const [resendingReceiptOrderId, setResendingReceiptOrderId] = useState<string | null>(null);
  const [refundDialogOrder, setRefundDialogOrder] = useState<PaymentHistoryOrder | null>(null);
  const [refundForm, setRefundForm] = useState<RefundFormState>({
    orderId: "",
    contactEmail: "",
    reason: "",
    refundAccount: "",
  });
  const [refundFormError, setRefundFormError] = useState<string | null>(null);
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);

  // Coupon validation
  const {
    status: couponStatus,
    discount: couponDiscount,
    error: couponError,
    validate: validateCoupon,
    reset: resetCoupon,
  } = useCouponValidation({ planCode: "PLUS", purpose: "plus_subscription", originalAmount: PLUS_MONTHLY_PRICE_VND });
  const [couponCode, setCouponCode] = useState(sessionStorage.getItem("billing:couponCode") ?? "");

  const handleCouponChange = useCallback((discount: DiscountInfo | null) => {
    try {
      if (discount?.discountCode) {
        sessionStorage.setItem("billing:couponCode", discount.discountCode);
      } else {
        sessionStorage.removeItem("billing:couponCode");
      }
    } catch { /* non-critical */ }
  }, []);

  // Sync coupon validation state with sessionStorage
  useEffect(() => {
    if (couponStatus === "valid" && couponDiscount) {
      handleCouponChange(couponDiscount);
    } else if (couponStatus === "invalid" || couponStatus === "idle") {
      handleCouponChange(null);
    }
  }, [couponStatus, couponDiscount, handleCouponChange]);

  const returnStatus = searchParams.get("status");
  const isCheckoutReturn = returnStatus === "success" && realMode;
  const signedInUserId = authContext?.user?.uid ?? null;
  const authLoading = authContext?.authLoading ?? false;
  const emailNeedsVerification = authContext?.user ? !canRequestRefund(authContext.user) : false;
  const canLoadPaymentHistory = realMode && signedInUserId !== null && !emailNeedsVerification;

  const {
    paymentHistory,
    setPaymentHistory,
    isLoadingPaymentHistory,
    isRetryingPaymentHistory,
    paymentHistoryError,
    loadPaymentHistory,
  } = usePaymentHistory(canLoadPaymentHistory);
  const paymentHistoryState = !canLoadPaymentHistory
    ? signedInUserId === null
      ? "signed-out"
      : "email-unverified"
    : isRetryingPaymentHistory
      ? "retrying"
      : isLoadingPaymentHistory
        ? "loading"
        : paymentHistoryError
          ? "error"
          : paymentHistory.length === 0
            ? "empty"
            : "ready";

  const { checkoutReturnStatus, retry: retryCheckoutEntitlement } = useCheckoutReturn({
    isCheckoutReturn,
    searchParams,
    setSearchParams,
    reloadUserData,
  });

  const billingStatus = useMemo(() => getBillingProviderStatus(), []);
  const paidCheckoutDisabled = isPaidCheckoutDisabled();
  const profileEmail = authContext?.user?.email?.trim() ?? "";
  const subscription = userData.subscription;
  const expiryInfo = useMemo(() => getBillingExpiryInfo(subscription), [subscription]);
  const graceState = useMemo(() => getSubscriptionGraceState(userData), [userData]);

  const [saleEvent, setSaleEvent] = useState<SaleEventInfo | null>(null);
  const canLoadSaleEvent = !realMode || (!authLoading && signedInUserId !== null);

  useEffect(() => {
    if (!canLoadSaleEvent) {
      setSaleEvent(null);
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams({
      purpose: "plus_subscription",
      amount: String(PLUS_MONTHLY_PRICE_VND),
    });

    apiClient.get<{ active: boolean } & Record<string, unknown>>(`/billing/active-sale-event?${params.toString()}`).then((data) => {
      if (cancelled) return;
      if (data?.active) {
        const discountType = data.discountType === "percentage" || data.discountType === "fixed" ? data.discountType : undefined;
        setSaleEvent({
          name: typeof data.name === "string" && data.name.trim() ? data.name : "Đang giảm giá",
          discountPercent: discountType === "percentage" ? getNumberField(data.discountValue) : undefined,
          discountValue: discountType === "fixed" ? getNumberField(data.discountValue) : undefined,
          discountType,
          discountAmount: getNumberField(data.discountAmount),
          finalAmount: getNumberField(data.finalAmount),
          endsAt: typeof data.endsAt === "string" ? data.endsAt : null,
        });
      } else {
        setSaleEvent(null);
      }
    }).catch(() => { /* sale event is optional */ });
    return () => { cancelled = true; };
  }, [canLoadSaleEvent]);

  const lastEntitlementSync = useMemo(() => getLastEntitlementSyncSnapshot(), []);
  const lastRestoreAccess = useMemo(() => getLastRestoreAccessSnapshot(), []);
  const latestRefundEligibleOrder = useMemo(
    () => paymentHistory.find((order) => isOrderRefundEligible(order) && !order.refundRequest) ?? null,
    [paymentHistory],
  );

  const handleOpenUpgrade = (context: PremiumFeatureContext = "plan") => {
    if (paidCheckoutDisabled) {
      toast.info(
        "Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh hưởng. Nếu bạn muốn nâng cấp ngay, liên hệ support để mở Plus thủ công.",
      );
      return;
    }
    trackPaywallCtaClicked({
      goalId: undefined,
      context,
      source: "settings",
      currentPlan: currentPlanCode,
      recommendedPlan: "PLUS",
      targetPlan: "PLUS",
      placement: "billing_plan_page",
    });

    setUpgradeContext(context);
    setIsUpgradeDialogOpen(true);
  };

  const handleSyncEntitlements = async () => {
    setIsSyncing(true);
    try {
      const result = await syncEntitlementsWithProvider();
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
      reloadUserData();
    } catch (error: unknown) {
      if (!toastBillingNetworkError(error, { surface: "BillingPlan", action: "sync_entitlements" })) {
        logBillingUiError(error, { surface: "BillingPlan", action: "sync_entitlements" });
        toast.error("Không thể kiểm tra quyền trên tài khoản. Vui lòng thử lại.");
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestoreAccess = async () => {
    setIsRestoring(true);
    try {
      const result = await restorePlanAccess();
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
      reloadUserData();
    } catch (error: unknown) {
      if (!toastBillingNetworkError(error, { surface: "BillingPlan", action: "restore_access" })) {
        logBillingUiError(error, { surface: "BillingPlan", action: "restore_access" });
        toast.error("Không thể khôi phục quyền lúc này. Vui lòng thử lại.");
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const handleOpenPortal = async () => {
    setIsOpeningPortal(true);
    try {
      const result = await openBillingCustomerPortal();
      if (result.ok && result.url) {
        window.open(result.url, "_blank", "noopener,noreferrer");
      } else if (result.ok) {
        toast.success(result.message);
      } else {
        toast.info(result.message);
      }
    } catch (error: unknown) {
      if (!toastBillingNetworkError(error, { surface: "BillingPlan", action: "open_customer_portal" })) {
        logBillingUiError(error, { surface: "BillingPlan", action: "open_customer_portal" });
        toast.error("Không thể mở trang quản lý thanh toán. Vui lòng thử lại.");
      }
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const handleCheckoutComplete = (planCode: PricingPlanCode) => {
    reloadUserData();
    if (planCode !== "FREE") {
      toast.success(`Đã cập nhật ${getPlanLabel(planCode)} trên tài khoản của bạn.`);
      navigate(billingReturnUrl);
    }
  };

  const formatDate = (iso: string | null | undefined): string => {
    if (!iso) return "—";
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const currentPlanName = currentPlanDefinition?.name ?? getPlanLabel(currentPlanCode);
  const providerLabel = billingStatus.providerLabel || getBillingProviderModeLabel(billingStatus.mode);
  const isPaidPlan = currentPlanCode !== "FREE";
  const isPendingCancellation = Boolean(subscription?.cancelAtPeriodEnd && subscription?.status !== "canceled");
  const scheduleLabel = isPendingCancellation ? "Kết thúc" : "Gia hạn";
  const renewalLabel =
    isPaidPlan && subscription?.renewsAt
      ? `${isPendingCancellation ? "Kết thúc" : "Gia hạn"} ngày ${formatDate(subscription.renewsAt)}`
      : isPaidPlan
        ? `${isPendingCancellation ? "Kết thúc" : "Gia hạn"} ngày Đang chuẩn bị`
        : null;
  const cancelEffectiveDate =
    subscription?.renewsAt && formatDate(subscription.renewsAt) !== "—"
      ? formatDate(subscription.renewsAt)
      : "ngày kết thúc chu kỳ hiện tại";
  const persistentCancelMessage = isPendingCancellation
    ? `Plus sẽ kết thúc vào ${cancelEffectiveDate}. Bạn vẫn dùng gói đến hết chu kỳ hiện tại.`
    : null;
  const cancelBannerMessage = cancelSubscriptionMessage ?? persistentCancelMessage;

  const isInRenewalPriority = graceState.inGracePeriod;
  const isExpired = expiryInfo.isExpired && !graceState.active;
  const shouldShowExpiryNotice =
    realMode && subscription?.planCode === "PLUS" && (isInRenewalPriority || expiryInfo.isExpiringSoon || isExpired);

  const handleConfirmStopUsing = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsCancelingSubscription(true);
    try {
      const result = await cancelSubscriptionOnServer();
      if (result.ok) {
        setCancelSubscriptionMessage(result.message);
        setShowStopUsingConfirm(false);
        toast.success(result.message);
        reloadUserData();
      } else {
        toast.error(result.message);
      }
    } catch (error: unknown) {
      if (!toastBillingNetworkError(error, { surface: "BillingPlan", action: "cancel_subscription" })) {
        logBillingUiError(error, { surface: "BillingPlan", action: "cancel_subscription" });
        toast.error("Không thể hủy gói lúc này. Vui lòng thử lại.");
      }
    } finally {
      setIsCancelingSubscription(false);
    }
  };

  const openRefundDialog = (order: PaymentHistoryOrder, reason = "") => {
    if (emailNeedsVerification) {
      rememberEmailVerificationReturnPath("/billing/plan");
      toast.error(getEmailVerificationRequiredMessage("refund"));
      return;
    }

    setRefundDialogOrder(order);
    setRefundForm({
      orderId: order.orderId,
      contactEmail: profileEmail,
      reason,
      refundAccount: "",
    });
    setRefundFormError(null);
  };

  const handleRequestUnusedCycleRefund = () => {
    if (!latestRefundEligibleOrder) {
      toast.info(`Không có đơn đã thanh toán còn trong thời hạn hoàn tiền ${getRefundWindowDays()} ngày.`);
      return;
    }

    openRefundDialog(
      latestRefundEligibleOrder,
      "Tôi không muốn tiếp tục sử dụng Plus và muốn yêu cầu hoàn tiền cho phần chu kỳ chưa dùng.",
    );
  };

  const canSubmitRefundRequest =
    refundForm.orderId.trim().length > 0 &&
    refundForm.contactEmail.trim().length > 0 &&
    refundForm.reason.trim().length > 0 &&
    refundForm.refundAccount.trim().length > 0 &&
    !isSubmittingRefund;

  const handleSubmitRefundRequest = async () => {
    if (!refundDialogOrder || !canSubmitRefundRequest) return;
    if (emailNeedsVerification) {
      const message = getEmailVerificationRequiredMessage("refund");
      setRefundFormError(message);
      toast.error(message);
      return;
    }

    setIsSubmittingRefund(true);
    setRefundFormError(null);
    try {
      const response = await apiClient.post<RefundRequestResponse>(
        `/billing/orders/${encodeURIComponent(refundDialogOrder.orderId)}/refund-request`,
        {
          contactEmail: refundForm.contactEmail.trim(),
          reason: refundForm.reason.trim(),
          refundAccount: refundForm.refundAccount.trim(),
        },
      );
      const refundRequest: PaymentHistoryRefundRequest = {
        status: response.request.status,
        createdAt: response.request.createdAt,
        resolvedAt: response.request.resolvedAt,
      };
      setPaymentHistory((orders) =>
        orders.map((order) =>
          order.orderId === refundDialogOrder.orderId
            ? {
                ...order,
                refundRequest,
              }
            : order,
        ),
      );
      toast.success("Đã gửi yêu cầu hoàn tiền — sẽ xử lý trong 3-7 ngày làm việc.");
      setRefundDialogOrder(null);
    } catch (error: unknown) {
      if (
        toastBillingNetworkError(error, {
          surface: "BillingPlan",
          action: "submit_refund_request",
          orderId: refundDialogOrder.orderId,
          amount: refundDialogOrder.amount,
          status: refundDialogOrder.status,
        })
      ) {
        setRefundFormError("Mạng có vấn đề, vui lòng thử lại");
      } else {
        logBillingUiError(error, {
          surface: "BillingPlan",
          action: "submit_refund_request",
          orderId: refundDialogOrder.orderId,
          amount: refundDialogOrder.amount,
          status: refundDialogOrder.status,
        });
        const message = toAppError(error).message || "Không thể gửi yêu cầu hoàn tiền. Vui lòng thử lại sau.";
        setRefundFormError(message);
        toast.error(message);
      }
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const handleRenewPlan = () => {
    if (paidCheckoutDisabled) {
      toast.info(
        "Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh hưởng. Nếu bạn muốn gia hạn ngay, liên hệ support để xử lý thủ công.",
      );
      return;
    }
    trackPaywallCtaClicked({
      goalId: undefined,
      context: "plan",
      source: "settings",
      currentPlan: currentPlanCode,
      recommendedPlan: "PLUS",
      targetPlan: "PLUS",
      placement: "billing_plan_renew",
    });
    navigate("/billing/confirm");
  };

  const handleCopySupportMessage = async () => {
    const latestOrderId = paymentHistory[0]?.orderId ?? "chưa có mã đơn";
    const message = [
      "Tôi cần hỗ trợ thanh toán Dear Our Future.",
      `Mã đơn gần nhất: ${latestOrderId}`,
      `Gói hiện tại: ${currentPlanCode}`,
      "Tôi sẽ gửi kèm mã giao dịch hoặc hóa đơn từ đơn vị thanh toán nếu có.",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(message);
      toast.success("Đã sao chép nội dung hỗ trợ.");
    } catch {
      toast.info("Không thể sao chép tự động. Bạn có thể gửi mã đơn và ảnh chuyển khoản cho hỗ trợ.");
    }
  };

  const handleResendReceipt = async (orderId: string) => {
    setResendingReceiptOrderId(orderId);
    try {
      const response = await apiClient.post<ResendReceiptResponse>(
        `/billing/orders/${encodeURIComponent(orderId)}/resend-receipt`,
      );
      setPaymentHistory((orders) =>
        orders.map((order) =>
          order.orderId === orderId
            ? { ...order, receiptSentAt: response.receiptSentAt ?? new Date().toISOString() }
            : order,
        ),
      );
      toast.success("Đã gửi lại biên nhận thanh toán.");
    } catch (error: unknown) {
      const order = paymentHistory.find((item) => item.orderId === orderId);
      if (
        !toastBillingNetworkError(error, {
          surface: "BillingPlan",
          action: "resend_receipt",
          orderId,
          amount: order?.amount,
          status: order?.status,
        })
      ) {
        logBillingUiError(error, {
          surface: "BillingPlan",
          action: "resend_receipt",
          orderId,
          amount: order?.amount,
          status: order?.status,
        });
        toast.error(toAppError(error).message || "Chưa gửi lại được biên nhận. Vui lòng thử lại sau.");
      }
    } finally {
      setResendingReceiptOrderId(null);
    }
  };

  // Compute discount info
  const activeDiscount = couponDiscount?.valid ? couponDiscount : null;
  const effectiveSaleEvent = saleEvent;
  const saleFinalAmount = effectiveSaleEvent?.finalAmount ?? (effectiveSaleEvent ? getPlusSaleFallbackFinalAmount(effectiveSaleEvent) : undefined);
  const displayDiscountAmount = activeDiscount
    ? (activeDiscount.discountAmount ?? (activeDiscount.discountPercent ? Math.round(PLUS_MONTHLY_PRICE_VND * activeDiscount.discountPercent / 100) : activeDiscount.discountValue ?? 0))
    : undefined;
  const displayFinalAmount = activeDiscount?.finalAmount ?? (displayDiscountAmount ? Math.max(PLUS_MONTHLY_PRICE_VND - displayDiscountAmount, 1000) : undefined);
  const hasActiveDiscount = activeDiscount !== null || effectiveSaleEvent !== null;
  const couponInputId = "billing-coupon-code";
  const couponHelpId = "billing-coupon-help";
  const couponErrorId = "billing-coupon-error";
  const couponDescribedBy = couponStatus === "invalid" && couponError
    ? `${couponHelpId} ${couponErrorId}`
    : couponHelpId;

  const freePlan = PLAN_DEFINITIONS.find((p) => p.code === "FREE");
  const plusPlan = PLAN_DEFINITIONS.find((p) => p.code === "PLUS");
  const plusDisplayAmount = displayFinalAmount ?? saleFinalAmount ?? PLUS_MONTHLY_PRICE_VND;
  const plusHasDiscount = plusDisplayAmount < PLUS_MONTHLY_PRICE_VND;
  const plusBadgeLabel = activeDiscount?.discountName
    ? activeDiscount.discountName
    : effectiveSaleEvent
      ? effectiveSaleEvent.name
      : isPaidPlan
        ? "Đang dùng"
        : "Ưu đãi khởi đầu";
  const supportEmail = BILLING_SUPPORT_EMAIL || "support@dearourfuture.com";

  return (
    <div className="mx-auto flex w-full max-w-[1192px] flex-col gap-6 px-5 pb-12 pt-5 lg:gap-7 lg:px-12 lg:pb-16 lg:pt-8">
      <ScreenGuide {...SCREEN_GUIDES.billingPlan} autoOpen />

      {/* ===== DIALOGS (giữ nguyên logic) ===== */}
      <Dialog open={refundDialogOrder !== null} onOpenChange={(open) => !open && setRefundDialogOrder(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Yêu cầu hoàn tiền</DialogTitle>
            <DialogDescription>
              Yêu cầu sẽ được gửi tới support để admin duyệt thủ công và chuyển khoản hoàn lại trong 3-7 ngày làm việc.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <label htmlFor="refund-order-id" className="text-sm font-medium text-app-ink">
                Mã đơn hàng
              </label>
              <Input id="refund-order-id" value={refundForm.orderId} readOnly className="bg-app-bg-subtle" />
            </div>
            <div className="grid gap-2">
              <label htmlFor="refund-contact-email" className="text-sm font-medium text-app-ink">
                Email liên hệ
              </label>
              <Input
                id="refund-contact-email"
                type="email"
                value={refundForm.contactEmail}
                onChange={(event) => setRefundForm((current) => ({ ...current, contactEmail: event.target.value }))}
                placeholder="you@example.com"
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="refund-reason" className="text-sm font-medium text-app-ink">
                Lý do hoàn tiền
              </label>
              <Textarea
                id="refund-reason"
                value={refundForm.reason}
                onChange={(event) => setRefundForm((current) => ({ ...current, reason: event.target.value }))}
                placeholder="Cho chúng tôi biết lý do bạn muốn hoàn tiền."
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="refund-account" className="text-sm font-medium text-app-ink">
                Số tài khoản ngân hàng nhận tiền hoàn
              </label>
              <Input
                id="refund-account"
                value={refundForm.refundAccount}
                onChange={(event) => setRefundForm((current) => ({ ...current, refundAccount: event.target.value }))}
                placeholder="Ngân hàng - Số TK - Chủ TK"
              />
              <p className="text-xs leading-5 text-app-ink-muted">
                Đây là thông tin PII, chỉ dùng để support chuyển khoản hoàn tiền thủ công.
              </p>
            </div>
            {refundFormError ? (
              <div className="rounded-[12px] bg-[var(--app-status-error-soft)] p-3 text-sm text-app-status-error">
                {refundFormError}
              </div>
            ) : null}
            {emailNeedsVerification ? (
              <div className="rounded-[12px] bg-[var(--app-status-warning-soft)] p-3 text-sm text-app-status-warning">
                Bạn cần xác minh email tài khoản trước khi yêu cầu hoàn tiền.
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefundDialogOrder(null)}
              disabled={isSubmittingRefund}
            >
              Huỷ
            </Button>
            <Button
              type="button"
              onClick={handleSubmitRefundRequest}
              disabled={!canSubmitRefundRequest || emailNeedsVerification}
            >
              {isSubmittingRefund ? "Đang gửi…" : "Gửi yêu cầu hoàn tiền"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UpgradePaywallDialog
        open={isUpgradeDialogOpen}
        onOpenChange={setIsUpgradeDialogOpen}
        context={upgradeContext}
        currentPlan={currentPlanCode}
        source="settings"
        checkoutMode="checkout"
        returnUrl={billingReturnUrl}
        onCheckoutComplete={handleCheckoutComplete}
      />

      <AlertDialog
        open={showStopUsingConfirm}
        onOpenChange={(open) => {
          if (!isCancelingSubscription) setShowStopUsingConfirm(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy Plus vào cuối chu kỳ hiện tại?</AlertDialogTitle>
            <AlertDialogDescription>
              Gói Plus sẽ được đánh dấu hủy vào cuối chu kỳ hiện tại, dự kiến {cancelEffectiveDate}. Bạn vẫn dùng Plus
              đến thời điểm đó. Hoàn tiền cho phần chu kỳ chưa dùng là yêu cầu riêng và vẫn đi qua luồng hỗ trợ/hoàn
              tiền.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCancelingSubscription}>Tiếp tục dùng Plus</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmStopUsing} disabled={isCancelingSubscription}>
              {isCancelingSubscription ? "Đang hủy..." : "Hủy gói cuối kỳ"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ===== PAGE HEADER ===== */}
      <div>
        <h1 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Gói và thanh toán
        </h1>
        <p className="mt-2 text-[16px] text-app-ink-muted">Đang dùng gói {currentPlanName}</p>
      </div>

      {/* ===== STATUS BANNERS ===== */}
      {paidCheckoutDisabled ? (
        <div
          data-testid="paid-checkout-disabled-banner"
          className="flex items-start gap-3 rounded-[12px] bg-[var(--app-status-warning-soft)] p-4 text-[15px] text-app-ink"
        >
          <LockKeyhole className="mt-0.5 size-5 shrink-0 text-app-status-warning" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Thanh toán đang tạm khóa.</p>
            <p className="mt-1 text-[14px] text-app-ink-muted">
              Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh
              hưởng. Nếu bạn muốn nâng cấp ngay, liên hệ{" "}
              {BILLING_SUPPORT_EMAIL ? (
                <a href={`mailto:${BILLING_SUPPORT_EMAIL}`} className="font-semibold text-app-accent hover:underline">
                  {BILLING_SUPPORT_EMAIL}
                </a>
              ) : (
                "đội hỗ trợ"
              )}{" "}
              để mở Plus thủ công.
            </p>
          </div>
        </div>
      ) : null}

      {checkoutReturnStatus === "pending" ? (
        <div className="flex items-center gap-3 rounded-[12px] bg-[var(--app-status-warning-soft)] p-4 text-[15px]">
          <Loader2 className="size-5 shrink-0 animate-spin text-app-status-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold text-app-ink">Đang chờ xác nhận thanh toán</p>
            <p className="text-[14px] text-app-ink-muted">
              Thanh toán đang được xử lý. Quyền sẽ được cập nhật khi hệ thống xác nhận.
            </p>
          </div>
        </div>
      ) : null}

      {checkoutReturnStatus === "confirmed" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] bg-app-accent-soft p-4 text-[15px]">
          <Shield className="size-5 shrink-0 text-app-accent" aria-hidden="true" />
          <div className="min-w-[200px] flex-1">
            <p className="font-semibold text-app-ink">Thanh toán đã xác nhận</p>
            <p className="text-[14px] text-app-ink-muted">Quyền Plus đã được kích hoạt trên tài khoản của bạn.</p>
          </div>
          <Button asChild size="sm">
            <Link to="/12-week-system">Bắt đầu kế hoạch 12 tuần</Link>
          </Button>
        </div>
      ) : null}

      {checkoutReturnStatus === "failed" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] bg-[var(--app-status-error-soft)] p-4 text-[15px]">
          <Shield className="size-5 shrink-0 text-app-status-error" aria-hidden="true" />
          <div className="min-w-[200px] flex-1">
            <p className="font-semibold text-app-status-error">Không thể kiểm tra thanh toán</p>
            <p className="text-[14px] text-app-ink-muted">
              Vui lòng nhấn &quot;Kiểm tra quyền nâng cao&quot; bên dưới hoặc thử lại sau.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={retryCheckoutEntitlement}>
            Thử lại
          </Button>
        </div>
      ) : null}

      {shouldShowExpiryNotice ? (
        <div
          className={`flex flex-wrap items-start gap-3 rounded-[12px] p-4 text-[15px] ${
            isExpired ? "bg-[var(--app-status-error-soft)]" : "bg-[var(--app-status-warning-soft)]"
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 size-5 shrink-0 ${isExpired ? "text-app-status-error" : "text-app-status-warning"}`}
            aria-hidden="true"
          />
          <div className="min-w-[200px] flex-1">
            <p className={`font-semibold ${isExpired ? "text-app-status-error" : "text-app-ink"}`}>
              {isInRenewalPriority
                ? `Đang trong giai đoạn ưu tiên gia hạn — còn ${graceState.daysRemaining} ngày`
                : isExpired
                  ? "Gói Plus đã hết hạn"
                  : `Gói Plus còn ${expiryInfo.daysLeft ?? 0} ngày`}
            </p>
            <p className="mt-1 text-[14px] text-app-ink-muted">
              {isInRenewalPriority
                ? "Quyền Plus vẫn được giữ trong thời gian này. Gia hạn ngay để không bị tạm dừng."
                : isExpired
                  ? "Quyền Plus đã được thu hồi. Gia hạn để mở lại khung gợi ý, đánh giá tuần nâng cao và thống kê."
                  : `Chu kỳ hiện tại hết hạn ngày ${formatBillingExpiryDate(expiryInfo.expiresAt)}. Gia hạn sớm để không bị gián đoạn quyền Plus.`}
            </p>
          </div>
          <Button size="sm" onClick={handleRenewPlan} disabled={paidCheckoutDisabled}>
            <RefreshCw className="size-4" aria-hidden="true" />
            {paidCheckoutDisabled ? "Tạm khóa thanh toán" : isInRenewalPriority ? "Gia hạn ngay" : "Gia hạn Plus"}
          </Button>
        </div>
      ) : null}

      {/* ===== PLAN CARDS (Miễn phí + Plus with Mầm peeking on top) ===== */}
      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:-mt-[42px]">
        {/* Miễn phí card */}
        <div className="order-2 flex flex-col md:order-1 md:pt-[118px]">
          <section className="flex flex-1 flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6">
            <div>
              <h2 className="font-serif text-[20px] font-bold leading-snug text-app-ink lg:text-[22px]">
                {freePlan?.name ?? "Miễn phí"}
              </h2>
              {currentPlanCode === "FREE" ? (
                <p className="mt-0.5 text-[15px] text-app-ink-muted">Gói bạn đang dùng</p>
              ) : null}
            </div>
            <div className="font-serif text-[34px] font-bold leading-[1.2] text-app-ink">0đ</div>
            <p className="text-[15px] leading-relaxed text-app-ink">
              Đủ để chạy trọn một chu kỳ 12 tuần và biết hôm nay cần làm gì.
            </p>
            <div className="flex flex-col gap-2.5 text-[15px] text-app-ink">
              {(
                freePlan?.highlights ?? [
                  "1 chu kỳ 12 tuần",
                  "Tối đa 3 mục tiêu và 1 vision board",
                  "Danh sách Hôm nay và check-in",
                  "Đánh giá tuần cơ bản",
                ]
              ).map((item) => (
                <div key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={2} aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Plus card column with Mầm peeking */}
        <div className="order-1 flex flex-col md:order-2">
          <div className="flex h-[82px] items-end gap-3 px-4 sm:h-[118px] sm:px-6">
            <span className="sm:hidden">
              <MamArtwork width={64} className="-mb-1.5" />
            </span>
            <span className="hidden sm:block">
              <MamArtwork width={92} className="-mb-1.5" />
            </span>
            <div className="pb-3.5 sm:pb-[26px]">
              <MamSpeechBubble message="Gói nào mình cũng đi cùng bạn." tone="tinted" />
            </div>
          </div>

          <section className="flex flex-1 flex-col gap-4 rounded-card bg-[var(--app-band)] p-5 text-white lg:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-[20px] font-bold leading-[1.3] text-white lg:text-[22px]">
                {plusPlan?.name ?? "Plus"}
              </h2>
              <span className="inline-flex items-center rounded-[6px] bg-[#C6EE4F] px-[9px] py-[2px] text-[13px] font-semibold text-[#10261B]">
                {plusBadgeLabel}
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-serif text-[34px] font-bold leading-[1.2] text-white">
                  {formatBillingVnd(plusDisplayAmount)}
                </span>
                <span className="text-[15px] text-[#C4DACB]">mỗi tháng</span>
                {effectiveSaleEvent && getSaleBadgeLabel(effectiveSaleEvent) ? (
                  <span className="rounded-[6px] bg-white/15 px-2 py-0.5 text-[12px] font-semibold text-[var(--app-highlight)]">
                    {getSaleBadgeLabel(effectiveSaleEvent)}
                  </span>
                ) : null}
              </div>
              {plusHasDiscount ? (
                <p className="mt-1 text-[14px] text-[#C4DACB]">
                  Giá thường <s>{formatBillingVnd(PLUS_MONTHLY_PRICE_VND)}</s>
                </p>
              ) : null}
            </div>

            <p className="text-[15px] leading-[1.5] text-white/95">
              Cho người muốn bắt đầu nhanh, giữ nhịp đều và có gợi ý cho tuần sau.
            </p>

            <div className="flex flex-col gap-2.5 text-[15px] text-white">
              {(
                plusPlan?.highlights ?? [
                  "Không giới hạn mục tiêu, chu kỳ và vision board",
                  "5 khung kế hoạch gợi ý theo kiểu mục tiêu",
                  "Đánh giá tuần kèm gợi ý cho tuần sau",
                  "Nhắc việc ưu tiên",
                  "Thống kê nâng cao",
                ]
              ).map((item) => (
                <div key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-5 shrink-0 text-[#C6EE4F]" strokeWidth={2} aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="mt-auto pt-2">
              {isInRenewalPriority && realMode ? (
                <Button
                  variant="lime"
                  size="lg"
                  className="w-full"
                  onClick={handleRenewPlan}
                  disabled={paidCheckoutDisabled}
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  {paidCheckoutDisabled ? "Tạm khóa thanh toán" : "Gia hạn ngay"}
                </Button>
              ) : currentPlanCode === "FREE" ? (
                <Button
                  variant="lime"
                  size="lg"
                  className="w-full"
                  onClick={() => handleOpenUpgrade("plan")}
                  disabled={paidCheckoutDisabled}
                  data-testid="billing-plan-upgrade-cta"
                >
                  {paidCheckoutDisabled ? "Tạm khóa thanh toán" : "Nâng cấp Plus"}
                </Button>
              ) : (
                <Button
                  variant="lime"
                  size="lg"
                  className="w-full"
                  onClick={handleOpenPortal}
                  disabled={isOpeningPortal || !billingStatus.manageBillingReady}
                  data-testid="billing-plan-manage-cta"
                >
                  <CreditCard className="size-4" aria-hidden="true" />
                  {billingStatus.manageBillingReady ? (isOpeningPortal ? "Đang mở…" : "Quản lý gói") : "Đang dùng Plus"}
                </Button>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ===== ACTIVE PLUS MANAGEMENT SECTION (shown when signed in as PLUS) ===== */}
      {isPaidPlan ? (
        <section className="flex flex-col gap-4 rounded-[16px] border border-app-line bg-app-surface p-[18px] lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-[20px] font-bold text-app-ink lg:text-[22px]">Gói hiện tại</h2>
              <p className="mt-0.5 text-[15px] text-app-ink-muted">
                Bạn đang dùng {currentPlanName} trên tài khoản này.
              </p>
            </div>
            <Badge variant="success">{currentPlanName}</Badge>
          </div>

          {cancelBannerMessage ? (
            <div
              className="rounded-[12px] bg-[var(--app-status-warning-soft)] p-4 text-[14px] text-app-ink"
              data-testid="billing-cancel-at-period-end-result"
            >
              <p className="font-semibold text-app-status-warning">
                {isPendingCancellation
                  ? "Plus sẽ kết thúc vào cuối chu kỳ hiện tại."
                  : "Đã ghi nhận yêu cầu hủy cuối kỳ."}
              </p>
              <p className="mt-1">{cancelBannerMessage}</p>
            </div>
          ) : null}

          <div className="divide-y divide-app-line border-t border-app-line text-[15px]">
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-app-ink-muted">{scheduleLabel}</span>
              <span className="font-medium text-app-ink">{renewalLabel}</span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-app-ink-muted">Đơn vị thanh toán</span>
              <span className="font-medium text-app-ink">Thanh toán qua {providerLabel}</span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-app-ink-muted">Trạng thái</span>
              <span className="font-medium text-app-ink">
                {isPendingCancellation
                  ? "Sẽ kết thúc cuối kỳ"
                  : isInRenewalPriority
                    ? "Đang chờ gia hạn ưu tiên"
                    : subscription?.status === "active"
                      ? "Đang hoạt động"
                      : subscription?.status === "trialing"
                        ? "Đang trong thời gian ưu đãi"
                        : subscription?.status === "canceled"
                          ? "Đã hủy"
                          : subscription
                            ? "Không hoạt động"
                            : "Đang chuẩn bị"}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-app-ink-muted">Chu kỳ</span>
              <span className="font-medium text-app-ink">
                {subscription?.billingCycle === "monthly"
                  ? "Tháng"
                  : subscription?.billingCycle === "quarterly"
                    ? "Quý"
                    : subscription
                      ? "Trọn chu kỳ"
                      : "Đang chuẩn bị"}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-app-ink-muted">Quyền Plus đang mở</span>
              <span className="text-right font-medium text-app-ink">
                {premiumStatusItems.filter((k) => entitlementKeys.includes(k)).map(getEntitlementLabel).join(", ") ||
                  `${entitlementKeys.length}/${premiumStatusItems.length}`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            {realMode ? (
              <Button size="sm" onClick={handleRenewPlan} disabled={paidCheckoutDisabled}>
                <RefreshCw className="size-4" aria-hidden="true" />
                {paidCheckoutDisabled ? "Tạm khóa thanh toán" : isInRenewalPriority ? "Gia hạn ngay" : "Gia hạn Plus"}
              </Button>
            ) : null}
            {realMode && !isPendingCancellation ? (
              <Button variant="outline" size="sm" onClick={() => setShowStopUsingConfirm(true)}>
                Tôi không muốn dùng nữa
              </Button>
            ) : null}
            {realMode ? (
              <Button variant="outline" size="sm" onClick={handleRequestUnusedCycleRefund}>
                Yêu cầu hoàn tiền cho chu kỳ chưa dùng
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ===== ROW 2: Mã giảm giá + Khi bạn thanh toán ===== */}
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:gap-8">
        {/* Mã giảm giá */}
        <section className="flex flex-col gap-3.5">
          <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]">
            Mã giảm giá
          </h2>
          <p id={couponHelpId} className="sr-only">
            Nhập mã giảm giá nếu bạn có ưu đãi.
          </p>
          <div className="flex gap-2.5">
            <label htmlFor={couponInputId} className="sr-only">
              Nhập mã giảm giá
            </label>
            <Input
              id={couponInputId}
              name="couponCode"
              type="text"
              placeholder="Nhập mã của bạn"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              aria-invalid={couponStatus === "invalid"}
              aria-describedby={couponDescribedBy}
              disabled={paidCheckoutDisabled}
              className="flex-1"
            />
            {couponStatus === "valid" || activeDiscount ? (
              <Button
                type="button"
                variant="outline"
                className="h-[48px] shrink-0"
                onClick={() => {
                  setCouponCode("");
                  resetCoupon();
                  handleCouponChange(null);
                }}
              >
                Xóa
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-[48px] shrink-0"
                onClick={() => {
                  if (couponCode.trim()) validateCoupon(couponCode.trim());
                }}
                disabled={paidCheckoutDisabled || couponStatus === "loading" || !couponCode.trim()}
              >
                {couponStatus === "loading" ? "Đang kiểm tra…" : "Áp dụng"}
              </Button>
            )}
          </div>
          {couponStatus === "invalid" && couponError ? (
            <p id={couponErrorId} className="text-[14px] font-medium text-app-status-error" aria-live="polite">
              {couponError}
            </p>
          ) : null}
          {hasActiveDiscount ? (
            <p className="text-[14px] font-medium text-app-accent">
              {activeDiscount
                ? `Đã áp dụng ${activeDiscount.discountName ?? activeDiscount.discountCode} — còn ${formatBillingVnd(plusDisplayAmount)}.`
                : effectiveSaleEvent
                  ? `Đang áp dụng ${effectiveSaleEvent.name} — còn ${formatBillingVnd(plusDisplayAmount)}.`
                  : null}
            </p>
          ) : null}
        </section>

        {/* Khi bạn thanh toán */}
        <section className="flex flex-col gap-3.5">
          <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]">
            Khi bạn thanh toán
          </h2>
          <div className="flex flex-col gap-2.5 text-[15px] text-app-ink">
            <div className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={2} aria-hidden="true" />
              <span>Plus chỉ mở sau khi giao dịch được xác nhận</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={2} aria-hidden="true" />
              <span>Biên nhận gửi qua email</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={2} aria-hidden="true" />
              <span>
                Hoàn tiền trong {getRefundWindowDays()} ngày nếu dùng chưa quá 25% chu kỳ.{" "}
                <Link to="/refund-policy" className="font-semibold text-app-accent hover:underline">
                  Xem chính sách
                </Link>
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ===== LỊCH SỬ THANH TOÁN ===== */}
      {realMode ? (
        <section
          className="flex flex-col gap-3.5"
          data-payment-history-state={paymentHistoryState}
          data-testid="billing-payment-history"
        >
          <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]">
            Lịch sử thanh toán
          </h2>

          {!canLoadPaymentHistory ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-app-line bg-app-surface px-5 py-4 text-[15px] text-app-ink-muted">
              {signedInUserId === null ? (
                <>
                  <p>Đăng nhập để xem lịch sử thanh toán gắn với tài khoản này.</p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/login">Đăng nhập</Link>
                  </Button>
                </>
              ) : (
                <p>Xác thực email để xem lịch sử thanh toán và biên nhận gắn với tài khoản này.</p>
              )}
            </div>
          ) : isLoadingPaymentHistory ? (
            <div className="flex items-center gap-3 rounded-[16px] border border-app-line bg-app-surface px-5 py-4 text-[15px] text-app-ink-muted">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {isRetryingPaymentHistory
                ? "Đang kết nối lại để tải lịch sử thanh toán..."
                : "Đang tải lịch sử thanh toán..."}
            </div>
          ) : paymentHistoryError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-app-line bg-app-surface px-5 py-4">
              <p className="text-[15px] text-app-status-error">{paymentHistoryError}</p>
              <Button variant="outline" size="sm" onClick={loadPaymentHistory}>
                Thử lại
              </Button>
            </div>
          ) : paymentHistory.length === 0 ? (
            <div className="rounded-[16px] border border-app-line bg-app-surface px-5 py-4">
              <p className="text-[16px] font-semibold text-app-ink">Chưa có giao dịch nào.</p>
              <p className="mt-0.5 text-[14px] text-app-ink-muted">
                Khi đơn vị thanh toán xác nhận giao dịch, biên nhận sẽ xuất hiện tại đây.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
              {paymentHistory.map((order) => (
                <div
                  key={order.orderId}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center lg:px-5 lg:py-[15px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-semibold text-app-ink">
                      {getBillingCycleLabel(order.billingCycle)}, {formatPaymentAmount(order.amount, order.currency)}
                    </div>
                    <div className="mt-0.5 text-[14px] text-app-ink-muted">
                      <span>{order.orderId}</span>
                      <span>
                        , {order.status === "completed" ? "trả" : "tạo"}{" "}
                        {formatPaymentDate(order.completedAt ?? order.createdAt)}
                      </span>
                    </div>
                    {order.status === "completed" && order.refundRequest ? (
                      <div className="mt-1 text-[13px] font-medium text-app-status-warning">
                        Hoàn tiền: {getRefundStatusLabel(order.refundRequest.status)}
                        {order.refundRequest.createdAt ? ` — gửi lúc ${formatPaymentDate(order.refundRequest.createdAt)}` : ""}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                    <Badge
                      variant={
                        order.status === "completed"
                          ? "success"
                          : order.status === "pending"
                            ? "warning"
                            : order.status === "failed"
                              ? "danger"
                              : "neutral"
                      }
                      className={getPaymentStatusClassName(order.status)}
                    >
                      {getPaymentStatusLabel(order.status)}
                    </Badge>
                    {order.status === "pending" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (paidCheckoutDisabled) return;
                          navigate(`/billing/checkout/${encodeURIComponent(order.orderId)}`);
                        }}
                        disabled={paidCheckoutDisabled}
                      >
                        {paidCheckoutDisabled ? "Tạm khóa thanh toán" : "Thanh toán tiếp"}
                      </Button>
                    ) : null}
                    {order.status === "completed" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResendReceipt(order.orderId)}
                        disabled={resendingReceiptOrderId === order.orderId}
                      >
                        {resendingReceiptOrderId === order.orderId ? "Đang gửi..." : "Gửi lại biên nhận"}
                      </Button>
                    ) : null}
                    {order.status === "completed" && !order.refundRequest && isOrderRefundEligible(order) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openRefundDialog(order)}
                        disabled={emailNeedsVerification}
                        title={
                          emailNeedsVerification ? "Bạn cần xác minh email trước khi yêu cầu hoàn tiền." : undefined
                        }
                      >
                        Yêu cầu hoàn tiền
                      </Button>
                    ) : null}
                    {order.invoiceUrl ? (
                      <Button variant="outline" size="sm" asChild>
                        <a href={order.invoiceUrl} target="_blank" rel="noreferrer">
                          Xem hóa đơn
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* ===== CẦN HỖ TRỢ? ===== */}
      <section className="flex flex-col gap-3.5">
        <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]">
          Cần hỗ trợ?
        </h2>

        <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
          {/* Row 1: Sync / Restore access */}
          <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center lg:px-5 lg:py-[15px]">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <RefreshCw
                className={`size-[22px] shrink-0 text-app-accent ${isSyncing || isRestoring ? "animate-spin" : ""}`}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-semibold text-app-ink">Đã trả tiền mà chưa có Plus</div>
                <div className="mt-0.5 text-[14px] text-app-ink-muted">
                  Kiểm tra lại quyền hoặc khôi phục gói đã mua
                  {lastEntitlementSync ? ` · Kiểm tra gần nhất ${formatDate(lastEntitlementSync.at)}` : ""}
                  {lastRestoreAccess ? ` · Khôi phục gần nhất ${formatDate(lastRestoreAccess.at)}` : ""}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <Button variant="outline" size="sm" onClick={handleSyncEntitlements} disabled={isSyncing}>
                {isSyncing ? "Đang kiểm tra…" : "Kiểm tra quyền nâng cao"}
              </Button>
              <Button variant="outline" size="sm" onClick={handleRestoreAccess} disabled={isRestoring}>
                {isRestoring ? "Đang khôi phục…" : "Khôi phục quyền đã mua"}
              </Button>
            </div>
          </div>

          {/* Row 2: Billing FAQ */}
          <Link
            to="/billing/faq"
            className="flex min-h-[56px] items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-app-bg-subtle lg:px-5 lg:py-[15px]"
          >
            <HelpCircle className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-semibold text-app-ink">Hỏi đáp thanh toán</div>
            </div>
            <ChevronRight className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
          </Link>

          {/* Row 3: Email support */}
          <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center lg:px-5 lg:py-[15px]">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <Mail className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-semibold text-app-ink">Gửi email cho hỗ trợ</div>
                <a
                  href={`mailto:${supportEmail}`}
                  className="mt-0.5 inline-block text-[14px] font-medium text-app-accent hover:underline"
                >
                  {supportEmail}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:shrink-0">
              <Button variant="outline" size="sm" onClick={handleCopySupportMessage}>
                Sao chép nội dung hỗ trợ
              </Button>
              <ChevronRight className="hidden size-5 shrink-0 text-app-ink-muted sm:block" aria-hidden="true" />
            </div>
          </div>
        </div>

        <p className="text-[13px] text-app-ink-muted">
          Khi tiếp tục thanh toán, bạn đồng ý với{" "}
          <Link to="/terms" className="font-semibold text-app-accent hover:underline">
            Điều khoản
          </Link>
          ,{" "}
          <Link to="/privacy" className="font-semibold text-app-accent hover:underline">
            Chính sách bảo mật
          </Link>{" "}
          và{" "}
          <Link to="/refund-policy" className="font-semibold text-app-accent hover:underline">
            Chính sách hoàn tiền
          </Link>
          .
        </p>
      </section>

      {/* ===== DEBUG INFO ===== */}
      {shouldShowBillingDebugUi() ? (
        <div className="rounded-[16px] border border-app-line bg-app-surface p-5">
          <h2 className="mb-2 text-sm font-semibold text-app-ink">Thông tin nhà cung cấp thanh toán</h2>
          <div className="grid gap-2 text-xs text-app-ink-muted sm:grid-cols-2">
            <div>
              <span>Nhà cung cấp: </span>
              {getBillingProviderModeLabel(billingStatus.mode)}
              {billingStatus.providerLabel ? ` (${billingStatus.providerLabel})` : ""}
            </div>
            <div>
              <span>Thanh toán: </span>
              {getBillingReadinessLabel(billingStatus.checkoutReady)}
            </div>
            <div>
              <span>Khôi phục: </span>
              {getBillingReadinessLabel(billingStatus.restoreReady)}
            </div>
            <div>
              <span>Đồng bộ quyền: </span>
              {getBillingReadinessLabel(billingStatus.entitlementSyncReady)}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
