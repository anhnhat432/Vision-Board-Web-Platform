import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  LockKeyhole,
  QrCode,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import * as QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { apiClient } from "@/lib/api/apiClient";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { Button } from "../components/ui/button";
import { isPaidCheckoutDisabled } from "../utils/app-mode";
import { logBillingUiError, toastBillingNetworkError } from "../utils/billing-ui-monitoring";
import { syncEntitlementsWithProvider } from "../utils/production";

// ─── Types ──────────────────────────────────────────────────────────────────

interface OrderStatusResponse {
  orderId: string;
  status: "pending" | "completed" | "expired" | "failed";
  amount: number;
  currency: string;
  provider?: string | null;
  bankAccount: string;
  bankName: string;
  accountName: string;
  qrDataUrl: string;
  checkoutUrl?: string | null;
  expiresAt: string | null;
  completedAt?: string | null;
  createdAt?: string | null;
}

type EntitlementSyncStatus = "idle" | "syncing" | "synced" | "failed";

const BILLING_SUPPORT_EMAIL = import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatCompactVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function isRenderableQrImageSrc(value: string | null | undefined): value is string {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("//")
  );
}

const BANK_BIN_LABELS: Record<string, string> = {
  "970422": "MB Bank",
  "970436": "Vietcombank",
  "970407": "Techcombank",
  "970416": "ACB",
  "970418": "BIDV",
  "970432": "VPBank",
  "970423": "TPBank",
  "970403": "Sacombank",
  "970441": "VIB",
  "970426": "MSB",
  "970443": "SHB",
  "970448": "OCB",
  "970437": "HDBank",
  "970449": "LPBank",
  "970429": "SCB",
  "970431": "Eximbank",
  "970425": "ABBANK",
  "970440": "SeABank",
  "970428": "Nam A Bank",
  "970419": "NCB",
  "970427": "VietABank",
  "970452": "KienlongBank",
};

function formatPaymentBankName(bankName: string, provider: string | null | undefined): string {
  const normalized = bankName.trim();
  const bankLabel = BANK_BIN_LABELS[normalized];
  if (bankLabel) return `${bankLabel} (${normalized})`;
  if (provider?.toLowerCase() === "payos" && /^\d{6}$/.test(normalized)) {
    return `Ngân hàng BIN ${normalized}`;
  }
  return normalized;
}

function getDisplayBankAccount(bankAccount: string, provider: string | null | undefined): string | null {
  const normalized = bankAccount.trim();
  if (!normalized || (provider?.toLowerCase() === "payos" && normalized.toLowerCase() === "payos")) {
    return null;
  }
  return normalized;
}

// ─── Component ──────────────────────────────────────────────────────────────

export function BillingCheckoutQR() {
  const { orderId: paramOrderId } = useParams<{ orderId?: string }>();
  const navigate = useNavigate();
  const { authLoading, user } = useAuthContext();

  const [order, setOrder] = useState<OrderStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const [entitlementSyncStatus, setEntitlementSyncStatus] = useState<EntitlementSyncStatus>("idle");
  const [entitlementSyncMessage, setEntitlementSyncMessage] = useState<string | null>(null);
  const [generatedQrDataUrl, setGeneratedQrDataUrl] = useState<string | null>(null);
  const [failedQrImageSrc, setFailedQrImageSrc] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const paidCheckoutDisabled = isPaidCheckoutDisabled();
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoSyncedOrderRef = useRef<string | null>(null);

  // Fetch order status
  const fetchStatus = useCallback(
    async (oid: string) => {
      try {
        const data = await apiClient.get<OrderStatusResponse>(
          user ? `/billing/order-status/${oid}` : `/billing/public-order-status/${oid}`,
        );
        if (data) {
          setError(null);
          setOrder(data);
          if (data.expiresAt) {
            setTimeLeft(Math.max(0, new Date(data.expiresAt).getTime() - Date.now()));
          }
          // Stop polling if terminal
          if (data.status === "completed" || data.status === "expired" || data.status === "failed") {
            if (pollRef.current) clearInterval(pollRef.current);
          }
        }
      } catch (err: unknown) {
        if (
          toastBillingNetworkError(err, { surface: "BillingCheckoutQR", action: "fetch_order_status", orderId: oid })
        ) {
          setError("Kiểm tra mạng rồi thử lại.");
        } else {
          logBillingUiError(err, { surface: "BillingCheckoutQR", action: "fetch_order_status", orderId: oid });
          setError("Kiểm tra mạng rồi thử lại.");
        }
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [user],
  );

  // Init: create or fetch
  useEffect(() => {
    if (authLoading) return;

    if (!paramOrderId) {
      navigate("/billing/confirm", { replace: true });
      return;
    }
    fetchStatus(paramOrderId);
    // Poll every 5s
    pollRef.current = setInterval(() => fetchStatus(paramOrderId), 5000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [authLoading, paramOrderId, fetchStatus, navigate]);

  // Countdown timer
  useEffect(() => {
    if (!order || order.status !== "pending" || timeLeft <= 0) return;
    countdownRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 1000;
        if (next <= 0 && countdownRef.current) clearInterval(countdownRef.current);
        return Math.max(0, next);
      });
    }, 1000);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [order, timeLeft]);

  // Copy to clipboard
  const copyToClipboard = useCallback((text: string, label: string, displayLabel: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(label);
        setCopyMessage(`Đã sao chép ${displayLabel}.`);
        setTimeout(() => {
          setCopied(null);
          setCopyMessage("");
        }, 2000);
      })
      .catch(() => {
        setCopyMessage(`Không thể tự sao chép ${displayLabel}. Bạn có thể chọn và sao chép thủ công.`);
      });
  }, []);

  const isHostedPayosCheckout = order?.provider?.toLowerCase() === "payos" && Boolean(order.checkoutUrl);
  const paymentQrPayload = order?.qrDataUrl?.trim() || "";
  const paymentQrImageSrc = isRenderableQrImageSrc(paymentQrPayload) ? paymentQrPayload : generatedQrDataUrl;
  const shouldRenderQrImage = Boolean(paymentQrImageSrc && paymentQrImageSrc !== failedQrImageSrc);
  const displayBankName = order ? formatPaymentBankName(order.bankName, order.provider) : "";
  const displayBankAccount = order ? getDisplayBankAccount(order.bankAccount, order.provider) : null;
  const bankAccountLabel = isHostedPayosCheckout ? "STK/Mã nhận PayOS" : "Số tài khoản";

  const openHostedCheckout = useCallback(() => {
    if (!order?.checkoutUrl) return;
    window.location.assign(order.checkoutUrl);
  }, [order?.checkoutUrl]);

  useEffect(() => {
    const qrPayload = order?.qrDataUrl?.trim();
    if (!qrPayload || isRenderableQrImageSrc(qrPayload)) {
      setGeneratedQrDataUrl(null);
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 360,
    })
      .then((dataUrl) => {
        if (!cancelled) setGeneratedQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [order?.qrDataUrl]);

  const syncCompletedOrderAccess = useCallback(async () => {
    if (!order || order.status !== "completed") return false;

    setEntitlementSyncStatus("syncing");
    setEntitlementSyncMessage(null);

    // Anonymous viewer of a public order receipt: never grant Plus locally.
    // Entitlement must be tied to an authenticated account via a verified
    // backend sync. Ask the user to sign in to claim Plus on their account.
    if (!user) {
      setEntitlementSyncStatus("failed");
      setEntitlementSyncMessage("Đã nhận thanh toán. Hãy đăng nhập vào tài khoản đã đặt đơn để mở quyền Plus.");
      return false;
    }

    try {
      await apiClient.post(`/billing/orders/${encodeURIComponent(order.orderId)}/claim`, {});
      const result = await syncEntitlementsWithProvider();
      if (result.ok && result.planCode !== "FREE") {
        setEntitlementSyncStatus("synced");
        setEntitlementSyncMessage(result.message);
        return true;
      }

      setEntitlementSyncStatus("failed");
      setEntitlementSyncMessage(
        result.message || "Đã nhận thanh toán nhưng chưa cập nhật được quyền Plus trên thiết bị này. Vui lòng thử lại.",
      );
      return false;
    } catch (syncError: unknown) {
      if (
        toastBillingNetworkError(syncError, {
          surface: "BillingCheckoutQR",
          action: "sync_completed_order_access",
          orderId: order.orderId,
          amount: order.amount,
          status: order.status,
        })
      ) {
        setEntitlementSyncMessage("Mạng có vấn đề, vui lòng thử lại");
      } else {
        logBillingUiError(syncError, {
          surface: "BillingCheckoutQR",
          action: "sync_completed_order_access",
          orderId: order.orderId,
          amount: order.amount,
          status: order.status,
        });
        setEntitlementSyncMessage(
          "Đã nhận thanh toán nhưng chưa cập nhật được quyền Plus trên thiết bị này. Vui lòng thử lại.",
        );
      }
      setEntitlementSyncStatus("failed");
      return false;
    }
  }, [order, user]);

  useEffect(() => {
    if (order?.status !== "completed") return;
    if (autoSyncedOrderRef.current === order.orderId) return;

    autoSyncedOrderRef.current = order.orderId;
    void syncCompletedOrderAccess();
  }, [order?.orderId, order?.status, syncCompletedOrderAccess]);

  const handleCompletedOrderContinue = useCallback(async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/billing/checkout/${order?.orderId}`)}`);
      return;
    }

    if (entitlementSyncStatus !== "synced") {
      const synced = await syncCompletedOrderAccess();
      if (!synced) return;
    }

    navigate("/12-week-system");
  }, [entitlementSyncStatus, navigate, order?.orderId, syncCompletedOrderAccess, user]);

  const handleRetryFetch = useCallback(() => {
    if (!paramOrderId || retrying) return;
    setRetrying(true);
    void fetchStatus(paramOrderId);
  }, [fetchStatus, paramOrderId, retrying]);

  // ─── Success state ──────────────────────────────────────────────────────

  if (order?.status === "completed") {
    const isSyncingEntitlement = entitlementSyncStatus === "syncing";
    const syncFailed = entitlementSyncStatus === "failed";

    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <div className="max-w-[680px] space-y-5">
          <Link
            to="/billing/plan"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Gói và thanh toán
          </Link>

          <div className="rounded-card border border-app-line bg-app-surface p-6 sm:p-8 space-y-5">
            <div className="flex size-14 items-center justify-center rounded-full bg-app-accent text-[var(--app-ink-on-accent)]">
              <CheckCircle2 className="size-7" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-[26px] font-bold text-app-ink">Thanh toán thành công!</h1>
              <p className="text-[15px] leading-relaxed text-app-ink-soft">
                {isSyncingEntitlement
                  ? "Đã nhận thanh toán. Đang cập nhật quyền Plus trên tài khoản của bạn..."
                  : syncFailed
                    ? "Đã nhận thanh toán, nhưng thiết bị này chưa lấy được quyền Plus từ tài khoản."
                    : "Gói Plus đã được kích hoạt. Chúc bạn có 12 tuần hiệu quả!"}
              </p>
              {entitlementSyncMessage ? (
                <p className={`text-[13px] leading-relaxed ${syncFailed ? "text-app-status-warning" : "text-app-accent"}`}>
                  {entitlementSyncMessage}
                </p>
              ) : null}
            </div>
            <div>
              <Button
                type="button"
                size="lg"
                onClick={handleCompletedOrderContinue}
                disabled={isSyncingEntitlement}
                className="min-h-11 bg-app-accent px-6 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-70"
              >
                {isSyncingEntitlement ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                {isSyncingEntitlement
                  ? "Đang cập nhật..."
                  : syncFailed && !user
                    ? "Đăng nhập để mở Plus"
                    : syncFailed
                      ? "Đồng bộ lại quyền Plus"
                      : "Bắt đầu ngay"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── Expired state ──────────────────────────────────────────────────────

  if (order?.status === "expired" || (order?.status === "pending" && timeLeft <= 0 && order?.expiresAt)) {
    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <div className="max-w-[680px] space-y-5">
          <Link
            to="/billing/plan"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Gói và thanh toán
          </Link>

          <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
            Mã thanh toán đã hết hạn
          </h1>

          <div className="flex items-start gap-3 rounded-control border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] px-4 py-3.5 text-[14px] text-app-ink">
            <Clock className="mt-0.5 size-5 shrink-0 text-app-status-warning" aria-hidden="true" />
            <p className="leading-relaxed">
              {paidCheckoutDisabled
                ? "Đang hoàn tất tích hợp hệ thống thanh toán mới — sẵn sàng trong tuần tới. Quyền hiện có không bị ảnh hưởng."
                : "Hết thời gian thanh toán cho đơn này. Nếu bạn chưa chuyển khoản, hãy tạo mã mới để tiếp tục."}
            </p>
          </div>

          <p className="text-[15px] leading-relaxed text-app-ink-soft">
            Nếu bạn đã chuyển khoản trước khi mã hết hạn, tiền vẫn an toàn. Hãy liên hệ{" "}
            <a
              href={`mailto:${BILLING_SUPPORT_EMAIL}`}
              className="font-semibold text-app-accent underline-offset-4 hover:underline"
            >
              {BILLING_SUPPORT_EMAIL}
            </a>{" "}
            để được hỗ trợ đối chiếu.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              size="lg"
              onClick={() => navigate(paidCheckoutDisabled ? "/billing/plan" : "/billing/confirm")}
              className="min-h-12 bg-app-accent px-6 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {paidCheckoutDisabled ? "Quay lại trang gói" : "Tạo đơn mới"}
            </Button>
            <Button type="button" size="lg" variant="outline" asChild className="min-h-12 px-5">
              <Link to="/contact">Liên hệ hỗ trợ</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Error state (mockup 40-quet-ma-qr-loi) ─────────────────────────────

  if (error && !order) {
    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <div className="max-w-[680px] space-y-5">
          <Link
            to="/billing/plan"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Gói và thanh toán
          </Link>

          <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
            Chưa tải được đơn hàng
          </h1>

          <div
            role="alert"
            className="flex items-start gap-3 rounded-control border border-app-status-error/40 bg-[var(--app-status-error-soft)] px-4 py-3.5 text-[15px] text-app-ink"
          >
            <WifiOff className="mt-0.5 size-5 shrink-0 text-app-status-error" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Không kết nối được với hệ thống thanh toán.</strong> {error}
            </p>
          </div>

          <p className="text-[15px] leading-relaxed text-app-ink-soft">
            Nếu bạn đã chuyển khoản, tiền vẫn an toàn. Plus sẽ mở khi hệ thống nhận được giao dịch.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              size="lg"
              onClick={handleRetryFetch}
              disabled={retrying}
              className="min-h-12 bg-app-accent px-6 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
            >
              <RefreshCw className={`size-4 ${retrying ? "animate-spin" : ""}`} aria-hidden="true" />
              {retrying ? "Đang thử lại..." : "Thử lại"}
            </Button>
            <Button type="button" size="lg" variant="outline" asChild className="min-h-12 px-5">
              <Link to="/contact">Liên hệ hỗ trợ</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Loading state ──────────────────────────────────────────────────────

  if (loading || !order) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-8 animate-spin text-app-accent" aria-hidden="true" />
          <p className="text-sm text-app-ink-muted">Đang tải thông tin thanh toán...</p>
        </div>
      </div>
    );
  }

  // ─── Kill-switch disabled state ─────────────────────────────────────────

  if (paidCheckoutDisabled && order.status === "pending") {
    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <div className="max-w-[680px] space-y-5">
          <Link
            to="/billing/plan"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Gói và thanh toán
          </Link>

          <div
            data-testid="paid-checkout-disabled-banner"
            className="rounded-card border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] p-6 sm:p-8 space-y-4"
          >
            <div className="flex size-12 items-center justify-center rounded-full bg-app-status-warning text-[var(--app-ink-on-accent)]">
              <LockKeyhole className="size-6" aria-hidden="true" />
            </div>
            <h1 className="font-serif text-[24px] font-bold text-app-ink">Thanh toán đang tạm khóa</h1>
            <p className="text-[15px] leading-relaxed text-app-ink-soft">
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
            <Button
              type="button"
              size="lg"
              onClick={() => navigate("/billing/plan")}
              className="min-h-11 bg-app-accent px-6 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
            >
              Quay lại trang gói
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Pending — QR checkout (mockup 40-quet-ma-qr) ───────────────────────

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
      <div className="sr-only" aria-live="polite">
        {copyMessage ||
          `Trạng thái đơn hàng: ${order.status}. ${timeLeft > 0 ? `Còn ${formatCountdown(timeLeft)} để thanh toán.` : ""}`}
      </div>

      <header className="space-y-2">
        <button
          type="button"
          onClick={() => navigate("/billing/plan")}
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Quay lại
        </button>
        <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Quét mã để thanh toán
        </h1>
        <p className="text-[15px] text-app-ink-muted">Mở ứng dụng ngân hàng, quét mã và xác nhận.</p>
      </header>

      <div className="mt-6 grid gap-6 lg:mt-7 lg:grid-cols-2 lg:items-start lg:gap-8">
        {/* Left card: QR on solid white surface + amount + countdown + pending notice */}
        <section className="flex flex-col items-center gap-5 rounded-card border border-app-line bg-app-surface p-6">
          {shouldRenderQrImage ? (
            <div className="rounded-[14px] border border-app-line bg-white p-4">
              <img
                src={paymentQrImageSrc ?? undefined}
                alt="Mã thanh toán tự động"
                className="h-[240px] w-[240px] object-contain sm:h-[250px] sm:w-[250px]"
                loading="eager"
                onError={() => setFailedQrImageSrc(paymentQrImageSrc)}
              />
            </div>
          ) : (
            <div className="flex h-[250px] w-[250px] flex-col items-center justify-center rounded-[14px] border border-app-line bg-app-bg-subtle p-5 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-app-accent-soft text-app-accent">
                <QrCode className="size-6" aria-hidden="true" />
              </div>
              <p className="mt-3 text-[14px] font-semibold text-app-ink">Đang tạo mã QR</p>
              <p className="mt-1 text-[12px] leading-relaxed text-app-ink-muted">
                Nếu mã chưa hiện, dùng thông tin chuyển khoản bên cạnh hoặc mở cổng thanh toán.
              </p>
              {order.checkoutUrl ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={openHostedCheckout}
                  className="mt-3 bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                >
                  <QrCode className="size-4" aria-hidden="true" />
                  Mở cổng thanh toán
                </Button>
              ) : null}
            </div>
          )}

          <div className="space-y-1 text-center">
            <p className="font-serif text-[32px] font-extrabold leading-none tabular-nums text-app-ink">
              {formatCompactVnd(order.amount)}
            </p>
            {timeLeft > 0 ? (
              <p className="text-[14px] tabular-nums text-app-ink-muted">
                Mã còn hiệu lực {formatCountdown(timeLeft)}
              </p>
            ) : null}
          </div>

          <div
            role="status"
            aria-live="polite"
            className="flex w-full items-start gap-2.5 rounded-control bg-app-accent-soft px-4 py-3 text-[14px] leading-relaxed text-app-ink"
          >
            <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-app-accent" aria-hidden="true" />
            <span>
              <strong>Đang chờ giao dịch.</strong> Giữ trang này mở, Plus sẽ tự kích hoạt sau khi hệ thống xác nhận.
            </span>
          </div>

          {isHostedPayosCheckout && shouldRenderQrImage ? (
            <Button type="button" variant="outline" onClick={openHostedCheckout} className="w-full sm:w-auto">
              <QrCode className="size-4" aria-hidden="true" />
              Mở PayOS nếu quét không được
            </Button>
          ) : null}
        </section>

        {/* Right column: Manual transfer list + warning + cancel */}
        <section className="min-w-0 space-y-4">
          <h2 className="font-serif text-[20px] font-bold text-app-ink">Hoặc chuyển khoản tay</h2>

          <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
            <TransferInfoRow
              label="Ngân hàng"
              value={displayBankName}
              onCopy={() => copyToClipboard(displayBankName, "bank", "ngân hàng")}
              isCopied={copied === "bank"}
            />
            <TransferInfoRow
              label={bankAccountLabel}
              value={displayBankAccount ?? "Quét QR hoặc mở cổng PayOS để lấy thông tin chuyển khoản chính xác"}
              onCopy={
                displayBankAccount
                  ? () => copyToClipboard(displayBankAccount, "account", "số tài khoản")
                  : undefined
              }
              isCopied={copied === "account"}
            />
            <TransferInfoRow
              label="Chủ tài khoản"
              value={order.accountName}
              onCopy={() => copyToClipboard(order.accountName, "name", "chủ tài khoản")}
              isCopied={copied === "name"}
            />
            <TransferInfoRow
              label="Số tiền"
              value={formatCompactVnd(order.amount)}
              onCopy={() => copyToClipboard(String(order.amount), "amount", "số tiền")}
              isCopied={copied === "amount"}
            />
            <TransferInfoRow
              label="Nội dung"
              value={order.orderId}
              onCopy={() => copyToClipboard(order.orderId, "desc", "nội dung chuyển khoản")}
              isCopied={copied === "desc"}
              mono
            />
          </div>

          {copyMessage ? (
            <p className="text-[13px] font-medium text-app-accent" aria-live="polite">
              {copyMessage}
            </p>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-control border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] px-4 py-3 text-[14px] leading-relaxed text-app-ink">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-app-status-warning" aria-hidden="true" />
            <span>
              <strong>Giữ nguyên nội dung chuyển khoản.</strong> Sai nội dung thì phải đối chiếu tay.
            </span>
          </div>

          <div className="pt-1">
            <Button type="button" variant="outline" onClick={() => navigate("/billing/plan")} className="min-h-11 px-5">
              Hủy thanh toán
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function TransferInfoRow({
  label,
  value,
  onCopy,
  isCopied,
  mono,
}: {
  label: string;
  value: string;
  onCopy?: () => void;
  isCopied: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
      <span className="shrink-0 text-[14px] text-app-ink-muted">{label}</span>
      <div className="flex min-w-0 items-center justify-end gap-2">
        <span
          className={`min-w-0 text-right text-[15px] font-semibold text-app-ink ${mono ? "font-mono break-all" : "break-words"}`}
        >
          {value}
        </span>
        {onCopy ? (
          <button
            type="button"
            onClick={onCopy}
            className="flex size-8 shrink-0 items-center justify-center rounded-control text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
            title={`Sao chép ${label}`}
            aria-label={`Sao chép ${label}`}
          >
            {isCopied ? (
              <CheckCircle2 className="size-4 text-app-accent" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}
