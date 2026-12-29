import { ArrowLeft, CheckCircle2, Loader2, LockKeyhole, QrCode } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { apiClient, toAppError } from "@/lib/api/apiClient";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { Button } from "../components/ui/button";
import { isPaidCheckoutDisabled } from "../utils/app-mode";
import { PLUS_MONTHLY_PRICE_VND, PLUS_PRICE_CYCLE_LABEL } from "../utils/billing-pricing";
import { getEmailVerificationRequiredMessage } from "../utils/email-verification-guard";
import { getBillingProvider, getBillingProviderStatus } from "../utils/production/billingProvider";
import { REFUND_POLICY_CONFIG } from "../utils/refund-policy-config";
import { getUserData } from "../utils/storage";

interface CheckoutInfoResponse {
  amount: number;
  currency: string;
  billingCycle: string;
  provider: string;
}

interface CheckoutSessionResponse {
  checkoutSessionId: string;
  checkoutUrl: string;
  expiresAt?: string;
  provider: string;
}

type CheckoutRedirectTarget = { kind: "internal"; path: string } | { kind: "external"; url: string };

const BILLING_SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";
const GENERIC_CHECKOUT_ERROR_MESSAGE = `Không thể tạo phiên thanh toán lúc này. Vui lòng thử lại sau hoặc liên hệ ${BILLING_SUPPORT_EMAIL}.`;
const { refundWindowDays, refundMaxUsedPercent } = REFUND_POLICY_CONFIG;

type CheckoutAppError = ReturnType<typeof toAppError> & {
  errorCode?: string;
  isNetworkError?: boolean;
  rateLimited?: boolean;
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function formatCompactVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function getPlanName(billingCycle: string): string {
  if (billingCycle === "yearly") return "Plus theo năm";
  if (billingCycle === "monthly") return "Plus theo tháng";
  if (billingCycle === "twelve_week") return "Plus theo chu kỳ 12 tuần";
  return `Plus theo ${PLUS_PRICE_CYCLE_LABEL}`;
}

function getAmount(info: CheckoutInfoResponse | null): number {
  return info?.amount && Number.isFinite(info.amount) ? info.amount : PLUS_MONTHLY_PRICE_VND;
}

function getCheckoutErrorMessage(error: unknown): string {
  const appError = toAppError(error) as CheckoutAppError;

  if (appError.rateLimited || appError.status === 429) {
    return "Bạn vừa thử tạo phiên thanh toán quá nhanh. Vui lòng đợi một lát rồi thử lại.";
  }

  if (appError.errorCode === "EMAIL_NOT_VERIFIED") {
    return getEmailVerificationRequiredMessage("critical");
  }

  if (appError.status === 401) {
    return "Vui lòng đăng nhập lại trước khi tạo phiên thanh toán.";
  }

  if (appError.status === 403) {
    return "Tài khoản hiện chưa đủ điều kiện tạo phiên thanh toán. Vui lòng kiểm tra email xác thực hoặc liên hệ hỗ trợ.";
  }

  if (appError.errorCode === "checkout_disabled") {
    return (
      "Thanh toán đang tạm khóa trong lúc hệ thống được hoàn tất. " +
      `Nếu bạn muốn nâng cấp ngay, liên hệ ${BILLING_SUPPORT_EMAIL} để được hỗ trợ.`
    );
  }

  if (appError.errorCode === "invalid_coupon" || appError.errorCode === "invalid_coupon_code") {
    return "Mã giảm giá không hợp lệ. Vui lòng kiểm tra lại mã hoặc bỏ mã để tiếp tục thanh toán.";
  }

  if (appError.isNetworkError) {
    return "Không thể kết nối đến hệ thống thanh toán. Kiểm tra mạng rồi thử lại.";
  }

  return GENERIC_CHECKOUT_ERROR_MESSAGE;
}

export function getCheckoutRedirectTarget(
  result: CheckoutSessionResponse | null | undefined,
  currentOrigin: string,
): CheckoutRedirectTarget | null {
  if (!result) return null;

  const provider = result.provider?.trim().toLowerCase() ?? "";
  const checkoutUrl = result.checkoutUrl?.trim() ?? "";

  if (provider !== "casso" && checkoutUrl) {
    try {
      const parsedUrl = new URL(checkoutUrl, currentOrigin);
      if (parsedUrl.origin === currentOrigin) {
        return { kind: "internal", path: `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}` };
      }
      return { kind: "external", url: parsedUrl.toString() };
    } catch {
      return null;
    }
  }

  if (result.checkoutSessionId) {
    return { kind: "internal", path: `/billing/checkout/${encodeURIComponent(result.checkoutSessionId)}` };
  }

  return null;
}

interface SaleEventInfo {
  name: string;
  discountPercent?: number;
  discountValue?: number;
  discountType?: "percentage" | "fixed";
  discountAmount?: number;
  finalAmount?: number;
}

function getNumberField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function BillingConfirm() {
  const navigate = useNavigate();
  const { authLoading, user } = useAuthContext();
  const [checkoutInfo, setCheckoutInfo] = useState<CheckoutInfoResponse | null>(null);
  const [receiptEmail, setReceiptEmail] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saleEvent, setSaleEvent] = useState<SaleEventInfo | null>(null);
  const submittingRef = useRef(false);

  const paidCheckoutDisabled = isPaidCheckoutDisabled();
  const billingProviderMode = getBillingProviderStatus().mode;
  const requiresCheckoutInfo = billingProviderMode === "api_contract";
  const checkoutInfoReady = !requiresCheckoutInfo || (!loadingInfo && checkoutInfo !== null);
  const userEmail = user?.email?.trim() ?? "";
  const emailVerified = user?.emailVerified === true;
  const canEditEmail = !user || !emailVerified;
  const baseAmount = getAmount(checkoutInfo);
  const saleFinalAmount =
    saleEvent?.finalAmount ??
    (saleEvent?.discountPercent
      ? Math.round((baseAmount * (100 - saleEvent.discountPercent)) / 100)
      : saleEvent?.discountValue
        ? Math.max(baseAmount - saleEvent.discountValue, 1000)
        : undefined);
  const amount = saleFinalAmount ?? baseAmount;
  const hasActiveSale = saleEvent !== null && saleFinalAmount !== undefined && saleFinalAmount < baseAmount;
  const discountDelta = hasActiveSale ? baseAmount - amount : 0;
  const planName = getPlanName(checkoutInfo?.billingCycle ?? "monthly");
  const emailInvalid = receiptEmail.trim().length > 0 && !isValidEmail(receiptEmail);
  const receiptEmailHelpId = "receipt-email-help";
  const receiptEmailErrorId = "receipt-email-error";
  const receiptEmailDescription = emailInvalid ? `${receiptEmailHelpId} ${receiptEmailErrorId}` : receiptEmailHelpId;
  const canSubmit =
    !paidCheckoutDisabled &&
    agreed &&
    isValidEmail(receiptEmail) &&
    checkoutInfoReady &&
    !submitting &&
    !authLoading;

  useEffect(() => {
    if (authLoading) return;
    const fallbackEmail = userEmail || "";
    setReceiptEmail((current) => current || fallbackEmail);
  }, [authLoading, userEmail]);

  useEffect(() => {
    if (paidCheckoutDisabled) {
      setLoadingInfo(false);
      return;
    }

    let cancelled = false;
    apiClient
      .get<CheckoutInfoResponse>("/billing/checkout-info")
      .then((data) => {
        if (cancelled) return;
        setCheckoutInfo(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(getCheckoutErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingInfo(false);
      });

    return () => {
      cancelled = true;
    };
  }, [paidCheckoutDisabled]);

  // Fetch active sale event so the confirmed amount matches what the user
  // saw on /billing/plan (backend getCheckoutInfo returns base price only).
  useEffect(() => {
    if (paidCheckoutDisabled) return;

    let cancelled = false;
    const params = new URLSearchParams({
      purpose: "plus_subscription",
      amount: String(PLUS_MONTHLY_PRICE_VND),
    });

    apiClient
      .get<{ active: boolean } & Record<string, unknown>>(`/billing/active-sale-event?${params.toString()}`)
      .then((data) => {
        if (cancelled) return;
        if (data?.active) {
          const discountType =
            data.discountType === "percentage" || data.discountType === "fixed" ? data.discountType : undefined;
          setSaleEvent({
            name: typeof data.name === "string" && data.name.trim() ? data.name : "Ưu đãi đang áp dụng",
            discountPercent: discountType === "percentage" ? getNumberField(data.discountValue) : undefined,
            discountValue: discountType === "fixed" ? getNumberField(data.discountValue) : undefined,
            discountType,
            discountAmount: getNumberField(data.discountAmount),
            finalAmount: getNumberField(data.finalAmount),
          });
        }
      })
      .catch(() => {
        /* sale event is optional */
      });

    return () => {
      cancelled = true;
    };
  }, [paidCheckoutDisabled]);

  const disabledReason = useMemo(() => {
    if (paidCheckoutDisabled || submitting) return null;
    if (requiresCheckoutInfo && loadingInfo) return null;
    if (requiresCheckoutInfo && !checkoutInfo) return "Chưa tải được thông tin thanh toán";
    if (!isValidEmail(receiptEmail)) return "Nhập email nhận biên nhận";
    if (!agreed) return "Cần đồng ý điều khoản trước";
    return null;
  }, [agreed, checkoutInfo, loadingInfo, paidCheckoutDisabled, receiptEmail, requiresCheckoutInfo, submitting]);

  const submitLabel = useMemo(() => {
    if (paidCheckoutDisabled) return "Tạm khóa thanh toán";
    if (submitting) return "Đang tạo thanh toán...";
    if (requiresCheckoutInfo && loadingInfo) return "Đang tải thông tin thanh toán";
    if (requiresCheckoutInfo && !checkoutInfo) return "Không thể tải thông tin thanh toán";
    return "Tới trang thanh toán";
  }, [checkoutInfo, loadingInfo, paidCheckoutDisabled, requiresCheckoutInfo, submitting]);

  const handleConfirm = useCallback(async () => {
    if (paidCheckoutDisabled) {
      setError(
        "Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh hưởng. " +
          `Nếu bạn muốn nâng cấp ngay, liên hệ ${BILLING_SUPPORT_EMAIL} để mở Plus thủ công.`,
      );
      return;
    }
    if (!canSubmit || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    let couponCode: string | undefined;
    try {
      couponCode = sessionStorage.getItem("billing:couponCode")?.trim() || undefined;
      if (couponCode) sessionStorage.removeItem("billing:couponCode");
    } catch {
      /* non-critical */
    }

    const billingStatus = getBillingProviderStatus();
    const isNonContractMode = billingStatus.mode !== "api_contract";

    // In local_test / mock_provider modes, delegate to the billing provider
    // so local upgrade or mock checkout works without a real backend.
    if (isNonContractMode) {
      try {
        const provider = getBillingProvider();
        const checkoutResult = await provider.startCheckout({
          planCode: "PLUS",
          context: "plan",
          returnUrl: `${window.location.origin}/billing/plan`,
        });

        if (checkoutResult.status === "upgraded" || checkoutResult.status === "already_active") {
          toast.success(checkoutResult.message);
          navigate("/billing/plan", { replace: true });
          return;
        }

        if (checkoutResult.checkoutUrl) {
          const redirectTarget = getCheckoutRedirectTarget(
            { checkoutSessionId: "", checkoutUrl: checkoutResult.checkoutUrl, provider: billingStatus.mode },
            window.location.origin,
          );
          if (redirectTarget?.kind === "external") {
            window.location.assign(redirectTarget.url);
            return;
          }
          if (redirectTarget?.kind === "internal") {
            navigate(redirectTarget.path, { replace: true });
            return;
          }
          window.location.assign(checkoutResult.checkoutUrl);
          return;
        }

        setError(checkoutResult.message || "Không thể tạo phiên thanh toán.");
      } catch (err: unknown) {
        setError(getCheckoutErrorMessage(err));
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
      return;
    }

    // api_contract (real) mode: use the backend checkout-session endpoint directly
    // so we can pass receiptEmail, billingCycle, couponCode, and clientUserId.
    if (!checkoutInfo) {
      setError(GENERIC_CHECKOUT_ERROR_MESSAGE);
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }

    try {
      const isPublicCheckout = !user;
      const result = await apiClient.post<CheckoutSessionResponse>(
        isPublicCheckout ? "/billing/public-checkout-session" : "/billing/checkout-session",
        {
          planCode: "PLUS",
          billingCycle: checkoutInfo.billingCycle,
          returnUrl: `${window.location.origin}/billing/checkout/__session_id__`,
          cancelUrl: `${window.location.origin}/billing/plan`,
          receiptEmail: receiptEmail.trim(),
          receiptName: user?.displayName ?? undefined,
          ...(couponCode ? { couponCode } : {}),
          ...(isPublicCheckout ? { clientUserId: getUserData().userId } : {}),
        },
      );

      const redirectTarget = getCheckoutRedirectTarget(result, window.location.origin);

      if (redirectTarget?.kind === "external") {
        window.location.assign(redirectTarget.url);
        return;
      }

      if (redirectTarget?.kind === "internal") {
        navigate(redirectTarget.path, { replace: true });
        return;
      }

      throw new Error("Không nhận được mã đơn hàng.");
    } catch (err: unknown) {
      setError(getCheckoutErrorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [canSubmit, checkoutInfo, navigate, paidCheckoutDisabled, receiptEmail, user]);

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pb-44 pt-5 lg:px-12 lg:pb-16 lg:pt-8">
      <div className="space-y-2">
        <Link
          to="/billing/plan"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Gói và thanh toán
        </Link>
        <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Xác nhận trước khi thanh toán
        </h1>
      </div>

      <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        {/* Left column: receipt email, payment method, legal consent, actions */}
        <section className="min-w-0 space-y-6">
          <div className="space-y-2">
            <label htmlFor="receipt-email" className="block text-[14px] font-semibold text-app-ink">
              Gửi biên nhận tới
            </label>
            <input
              id="receipt-email"
              name="receiptEmail"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={receiptEmail}
              onChange={(event) => setReceiptEmail(event.target.value)}
              disabled={!canEditEmail}
              aria-invalid={emailInvalid}
              aria-describedby={receiptEmailDescription}
              className="h-12 w-full rounded-control border border-app-line bg-app-surface px-4 text-[15px] text-app-ink outline-none transition focus:border-app-accent focus:ring-2 focus:ring-app-accent/25 disabled:bg-app-bg-subtle disabled:text-app-ink-muted"
              placeholder="ban@example.com"
            />
            <p id={receiptEmailHelpId} className="text-[13px] leading-relaxed text-app-ink-muted">
              {emailVerified
                ? "Email tài khoản đã xác minh nên biên nhận sẽ gửi về địa chỉ này."
                : "Nếu email tài khoản chưa xác minh hoặc bạn chưa đăng nhập, bạn có thể sửa email nhận biên nhận."}
            </p>
            {emailInvalid ? (
              <p id={receiptEmailErrorId} role="alert" className="text-[13px] font-medium text-app-status-error">
                Email nhận biên nhận chưa đúng định dạng.
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">Cách trả tiền</h2>
            <div className="flex items-center gap-3.5 rounded-card border-2 border-app-accent bg-app-surface px-4 py-4">
              <span
                className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-app-accent"
                aria-hidden="true"
              >
                <span className="size-2.5 rounded-full bg-app-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-app-ink">Chuyển khoản bằng mã QR</p>
                <p className="mt-0.5 text-[13px] text-app-ink-muted">
                  Thanh toán tự động qua nhà cung cấp thanh toán
                </p>
              </div>
              <QrCode className="size-6 shrink-0 text-app-ink-muted" aria-hidden="true" />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-app-ink">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              className="mt-0.5 size-5 shrink-0 rounded-[5px] border border-app-line accent-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
            />
            <span>
              Tôi đồng ý với{" "}
              <Link to="/terms" className="font-semibold text-app-accent underline-offset-4 hover:underline">
                Điều khoản
              </Link>{" "}
              và{" "}
              <Link to="/refund-policy" className="font-semibold text-app-accent underline-offset-4 hover:underline">
                Chính sách hoàn tiền
              </Link>
              .
            </span>
          </label>

          {paidCheckoutDisabled ? (
            <div
              data-testid="paid-checkout-disabled-banner"
              className="rounded-card border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] p-4 text-[14px] text-app-ink"
            >
              <p className="flex items-center gap-2 font-semibold">
                <LockKeyhole className="size-4 shrink-0 text-app-status-warning" aria-hidden="true" />
                Thanh toán đang tạm khóa.
              </p>
              <p className="mt-1.5 leading-relaxed text-app-ink-soft">
                Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh
                hưởng. Nếu bạn muốn nâng cấp ngay, liên hệ{" "}
                <a
                  href={`mailto:${BILLING_SUPPORT_EMAIL}`}
                  className="font-semibold text-app-accent underline-offset-4 hover:underline"
                >
                  {BILLING_SUPPORT_EMAIL}
                </a>{" "}
                để mở Plus thủ công.
              </p>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="rounded-card border border-app-status-error/40 bg-[var(--app-status-error-soft)] px-4 py-3 text-[14px] font-medium text-app-status-error"
            >
              {error}
            </div>
          ) : null}

          {/* Desktop actions */}
          <div className="hidden flex-wrap items-center gap-3 pt-1 lg:flex">
            <Button
              type="button"
              size="lg"
              onClick={handleConfirm}
              disabled={!canSubmit}
              className="min-h-12 bg-app-accent px-6 text-[15px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : paidCheckoutDisabled ? (
                <LockKeyhole className="size-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-4" aria-hidden="true" />
              )}
              {submitLabel}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => navigate("/billing/plan")}
              className="min-h-12 px-5 text-[15px]"
            >
              Quay lại
            </Button>
            {!canSubmit && !submitting && !paidCheckoutDisabled && disabledReason ? (
              <p className="text-[13px] text-app-ink-muted">{disabledReason}</p>
            ) : null}
          </div>
        </section>

        {/* Right column: Price summary card */}
        <aside className="rounded-card border border-app-line bg-app-surface p-6 space-y-4">
          <h2 className="font-serif text-[22px] font-bold text-app-ink">{planName}</h2>

          <div className="divide-y divide-app-line text-[15px]">
            {loadingInfo ? (
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-app-ink-muted">Giá gói</span>
                <span className="font-semibold text-app-ink">Đang tải...</span>
              </div>
            ) : hasActiveSale ? (
              <>
                <div className="flex items-center justify-between gap-3 py-3">
                  <span className="text-app-ink-muted">Giá thường</span>
                  <span className="tabular-nums text-app-ink">{formatCompactVnd(baseAmount)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <span className="text-app-ink-muted">{saleEvent?.name || "Ưu đãi đang áp dụng"}</span>
                  <span className="tabular-nums font-medium text-app-accent">-{formatCompactVnd(discountDelta)}</span>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-app-ink-muted">Giá gói</span>
                <span className="tabular-nums text-app-ink">{formatCompactVnd(amount)}</span>
              </div>
            )}

            <div className="flex items-baseline justify-between gap-3 pt-3.5">
              <span className="font-bold text-app-ink">Tổng</span>
              <span className="font-serif text-[22px] font-bold tabular-nums text-app-ink">
                {loadingInfo ? "Đang tải..." : formatCompactVnd(amount)}
              </span>
            </div>
          </div>

          <p className="text-[13px] leading-relaxed text-app-ink-muted">
            Hoàn tiền trong {refundWindowDays} ngày nếu dùng chưa quá {refundMaxUsedPercent}% chu kỳ.
          </p>

          <p className="border-t border-app-line pt-3 text-[13px] leading-relaxed text-app-ink-muted">
            Cần hỗ trợ? Liên hệ{" "}
            <a
              href={`mailto:${BILLING_SUPPORT_EMAIL}`}
              className="break-words font-semibold text-app-accent underline-offset-4 hover:underline"
            >
              {BILLING_SUPPORT_EMAIL}
            </a>
            .
          </p>
        </aside>
      </div>

      {/* Mobile sticky CTA flush above the 71px bottom nav bar */}
      <div className="fixed inset-x-0 bottom-[calc(71px+env(safe-area-inset-bottom))] z-30 border-t border-app-line bg-app-surface/95 px-5 py-3 backdrop-blur lg:hidden">
        {!canSubmit && !submitting && !paidCheckoutDisabled && disabledReason ? (
          <p className="mb-2 text-center text-[12px] text-app-ink-muted">{disabledReason}</p>
        ) : null}
        <Button
          type="button"
          size="lg"
          onClick={handleConfirm}
          disabled={!canSubmit}
          className="min-h-12 w-full bg-app-accent text-[15px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : paidCheckoutDisabled ? (
            <LockKeyhole className="size-4" aria-hidden="true" />
          ) : null}
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
