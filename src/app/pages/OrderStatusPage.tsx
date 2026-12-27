import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Loader2,
  Mail,
  Package,
  QrCode,
  RefreshCw,
  XCircle,
} from "lucide-react";
import * as QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { INCLUDED_DOCS } from "@/features/order/catalog/included";
import { formatVnd } from "@/features/order/lib/pricing";
import { apiClient } from "@/lib/api/apiClient";
import { getBackendOrderId } from "@/lib/api/orderLinkStore";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  type ApiOrder,
  type ApiOrderDiscount,
  createKitPaymentSession,
  getOrder as getBackendOrder,
  type KitPaymentSessionResponse,
} from "@/services/orderService";
import { Button } from "../components/ui/button";
import { isDemoMode } from "../utils/app-mode";
import { logBillingUiError, toastBillingNetworkError } from "../utils/billing-ui-monitoring";
import {
  getLatestOrder,
  getNextOrderStatus,
  getOrderById,
  getOrderStatusLabel,
  getOrderStatusStepIndex,
  getOrders,
  type LocalOrder,
  type LocalOrderDiscount,
  type OrderStatus,
  updateOrderStatus,
} from "../utils/order-storage";
import { formatCalendarDate } from "../utils/storage";

const UNLINKED_GOAL_TITLE = "Chưa gắn mục tiêu cụ thể";
const DEFAULT_FOCUS_AREA = "Chưa chọn trọng tâm";
const PAYMENT_ORDER_ID_PREFIX = "VB";
const PAYMENT_POLL_INTERVAL_MS = 5_000;
const PAYMENT_TIMEOUT_MS = 15 * 60 * 1000;
const TRANSFER_CONFIRM_DELAY_MS = 30 * 1000;
const PAYMENT_HELP_DELAY_MS = 5 * 60 * 1000;
const REDIRECT_AFTER_SUCCESS_MS = 1_200;

function getSupportEmail(): string {
  return import.meta.env.VITE_BILLING_SUPPORT_EMAIL?.trim() || "support@dearourfuture.com";
}

function formatCompactVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function formatPlacedTimestamp(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "";
  const time = parsed.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  return `Đặt lúc ${time}, ${day}/${month}`;
}

type PaymentOrderStatus = "pending" | "completed" | "expired" | "failed";

interface PaymentOrderStatusResponse {
  orderId: string;
  status: PaymentOrderStatus;
  amount: number;
  currency: string;
  discount?: LocalOrderDiscount | null;
  provider?: string | null;
  bankAccount: string;
  bankName: string;
  accountName: string;
  qrDataUrl: string;
  checkoutUrl?: string | null;
  expiresAt: string | null;
  completedAt?: string | null;
  createdAt?: string | null;
  description?: string | null;
  purpose?: string | null;
}

function isPaymentOrderId(value: string | undefined): value is string {
  return Boolean(value?.toUpperCase().startsWith(PAYMENT_ORDER_ID_PREFIX));
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getPaymentExpiresAt(order: PaymentOrderStatusResponse | null): number | null {
  if (!order) return null;
  if (order.expiresAt) {
    const expiresAtMs = new Date(order.expiresAt).getTime();
    if (Number.isFinite(expiresAtMs)) return expiresAtMs;
  }
  if (order.createdAt) {
    const createdAtMs = new Date(order.createdAt).getTime();
    if (Number.isFinite(createdAtMs)) return createdAtMs + PAYMENT_TIMEOUT_MS;
  }
  return null;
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

function createSupportMailto(orderId: string, isKitOrder = false): string {
  const subject = encodeURIComponent(`Hỗ trợ thanh toán đơn ${orderId}`);
  const body = isKitOrder
    ? encodeURIComponent(
        `Chào đội hỗ trợ,\n\nTôi đã chuyển khoản cho đơn kit ${orderId} nhưng trạng thái chưa được cập nhật. Nhờ đội kiểm tra giúp.\n`,
      )
    : encodeURIComponent(
        `Chào đội hỗ trợ,\n\nTôi đã chuyển khoản cho đơn ${orderId} nhưng chưa nhận quyền Plus. Nhờ đội kiểm tra giúp.\n`,
      );
  return `mailto:${getSupportEmail()}?subject=${subject}&body=${body}`;
}

/** Map backend status -> local display status. Backend has "confirmed"/"cancelled" which local doesn't. */
function normalizeBackendStatus(status: string): OrderStatus {
  switch (status) {
    case "printing":
    case "shipping":
    case "delivered":
      return status;
    case "confirmed":
      return "printing";
    default:
      return "pending";
  }
}

function mapApiDiscountToLocal(discount: ApiOrderDiscount | null | undefined): LocalOrderDiscount | undefined {
  if (!discount || discount.discountAmount <= 0) return undefined;
  return {
    source: discount.source,
    discountCode: discount.discountCode,
    discountId: discount.discountId,
    discountName: discount.discountName,
    discountPercent: discount.discountPercent,
    discountType: discount.discountType,
    discountAmount: discount.discountAmount,
    originalAmount: discount.originalAmount,
    finalAmount: discount.finalAmount,
  };
}

function getDiscountDisplayLabel(discount: LocalOrderDiscount): string {
  if (discount.discountCode) return `Mã ${discount.discountCode}`;
  if (discount.discountName) return discount.discountName;
  if (discount.source === "sale_event") return "Ưu đãi đang áp dụng";
  if (discount.source === "env_fallback") return "Ưu đãi tự động";
  return "Giảm giá";
}

function getStatusHeadline(status: OrderStatus, isCancelled: boolean): string {
  if (isCancelled) return "Đơn kit đã bị hủy";
  switch (status) {
    case "pending":
      return "Đơn kit đang chờ xác nhận";
    case "printing":
      return "Kit của bạn đang được in";
    case "shipping":
      return "Kit của bạn đang được giao";
    case "delivered":
      return "Kit của bạn đã được giao";
  }
}

/** Convert an ApiOrder to the LocalOrder display shape so the rest of the page renders unchanged. */
function mapBackendOrderToLocal(api: ApiOrder, localOrder: LocalOrder | null): LocalOrder {
  const addressParts = [
    api.shippingAddress.line1,
    api.shippingAddress.line2,
    api.shippingAddress.city,
    api.shippingAddress.country,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    id: localOrder?.id ?? api.id,
    createdAt: api.createdAt,
    updatedAt: api.updatedAt,
    status: api.status === "cancelled" ? "pending" : normalizeBackendStatus(api.status),
    goalId: api.goalSnapshot?.goalId ?? localOrder?.goalId ?? null,
    goalTitle: api.goalSnapshot?.title ?? localOrder?.goalTitle ?? UNLINKED_GOAL_TITLE,
    focusArea: api.goalSnapshot?.focusArea ?? localOrder?.focusArea ?? DEFAULT_FOCUS_AREA,
    fullName: api.fullName,
    email: api.email,
    phone: api.phone,
    shippingAddress: addressParts || localOrder?.shippingAddress || "",
    lines: api.lines ?? localOrder?.lines ?? [],
    subtotalVnd: api.subtotalVnd ?? localOrder?.subtotalVnd ?? 0,
    shippingVnd: api.shippingVnd ?? localOrder?.shippingVnd ?? 0,
    totalVnd: api.totalVnd ?? localOrder?.totalVnd ?? 0,
    discount: mapApiDiscountToLocal(api.discount) ?? localOrder?.discount,
    keywords: api.keywords ?? localOrder?.keywords ?? [],
    note: api.note ?? localOrder?.note ?? "",
  };
}

const ORDER_TIMELINE_STEPS: ReadonlyArray<{
  status: OrderStatus;
  description: string;
}> = [
  {
    status: "pending",
    description: "Đơn đã được ghi nhận và đang chờ xác nhận.",
  },
  {
    status: "printing",
    description: "Shop đang chuẩn bị và in nội dung kit.",
  },
  {
    status: "shipping",
    description: "Kit sẵn sàng thì được gửi đi.",
  },
  {
    status: "delivered",
    description: "",
  },
];

export function OrderStatusPage() {
  const navigate = useNavigate();
  const params = useParams();
  const { user } = useAuthContext();
  const demoMode = isDemoMode();
  const [order, setOrder] = useState<LocalOrder | null>(null);
  const [recentOrders, setRecentOrders] = useState<LocalOrder[]>([]);
  const [isBackendBacked, setIsBackendBacked] = useState(false);
  const [backendRawStatus, setBackendRawStatus] = useState<string | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<PaymentOrderStatusResponse | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentNow, setPaymentNow] = useState(() => Date.now());
  const [copiedPaymentField, setCopiedPaymentField] = useState<string | null>(null);
  const [transferConfirmedByUser, setTransferConfirmedByUser] = useState(false);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [successRedirecting, setSuccessRedirecting] = useState(false);
  const [generatedQrDataUrl, setGeneratedQrDataUrl] = useState<string | null>(null);
  const [failedQrImageSrc, setFailedQrImageSrc] = useState<string | null>(null);
  const paymentPageOpenedAtRef = useRef(Date.now());
  const paymentRedirectedRef = useRef(false);
  const paymentMode = isPaymentOrderId(params.orderId);

  const fetchPaymentOrder = useCallback(
    async (orderId: string) => {
      setPaymentError(null);
      try {
        const data = await apiClient.get<PaymentOrderStatusResponse>(
          `/billing/orders/${encodeURIComponent(orderId)}`,
        );
        setPaymentOrder(data);
        if (data.status === "completed" && !paymentRedirectedRef.current) {
          paymentRedirectedRef.current = true;
          setSuccessRedirecting(true);
          const isKitOrder = data.purpose === "physical_order";
          if (isKitOrder) {
            toast.success("Đơn kit đã thanh toán!");
          } else {
            toast.success("Plus đã kích hoạt!");
          }
          window.setTimeout(() => {
            navigate(isKitOrder ? "/order" : "/billing/plan", { replace: true });
          }, REDIRECT_AFTER_SUCCESS_MS);
        }
      } catch (error: unknown) {
        if (toastBillingNetworkError(error, { surface: "OrderStatusPage", action: "fetch_payment_order", orderId })) {
          setPaymentError("Mạng có vấn đề, vui lòng thử lại");
        } else {
          logBillingUiError(error, { surface: "OrderStatusPage", action: "fetch_payment_order", orderId });
          setPaymentError(error instanceof Error ? error.message : "Không tải được trạng thái thanh toán.");
        }
      } finally {
        setPaymentLoading(false);
      }
    },
    [navigate],
  );

  useEffect(() => {
    if (!paymentMode || !params.orderId) return;

    setOrder(null);
    setRecentOrders([]);
    setPaymentLoading(true);
    paymentPageOpenedAtRef.current = Date.now();
    paymentRedirectedRef.current = false;
    void fetchPaymentOrder(params.orderId);

    const poll = window.setInterval(() => {
      setPaymentOrder((currentOrder) => {
        const expiresAt = getPaymentExpiresAt(currentOrder);
        if (
          currentOrder?.status === "completed" ||
          currentOrder?.status === "expired" ||
          currentOrder?.status === "failed"
        ) {
          window.clearInterval(poll);
          return currentOrder;
        }
        if (expiresAt && Date.now() >= expiresAt) {
          window.clearInterval(poll);
          return currentOrder;
        }
        void fetchPaymentOrder(params.orderId as string);
        return currentOrder;
      });
    }, PAYMENT_POLL_INTERVAL_MS);

    return () => window.clearInterval(poll);
  }, [fetchPaymentOrder, params.orderId, paymentMode]);

  useEffect(() => {
    if (!paymentMode) return;
    const timer = window.setInterval(() => setPaymentNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [paymentMode]);

  const copyPaymentValue = useCallback((value: string, key: string) => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => {
        setCopiedPaymentField(key);
        window.setTimeout(() => setCopiedPaymentField((current) => (current === key ? null : current)), 1600);
      })
      .catch(() => setPaymentError("Không sao chép được. Bạn có thể chọn và sao chép thủ công."));
  }, []);

  const openHostedCheckout = useCallback(() => {
    if (!paymentOrder?.checkoutUrl) return;
    window.location.assign(paymentOrder.checkoutUrl);
  }, [paymentOrder?.checkoutUrl]);

  useEffect(() => {
    const qrPayload = paymentOrder?.qrDataUrl?.trim();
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
  }, [paymentOrder?.qrDataUrl]);

  const handleUserConfirmedTransfer = useCallback(async () => {
    if (!paymentOrder || confirmingTransfer) return;
    setConfirmingTransfer(true);
    setPaymentError(null);
    try {
      await apiClient.post(`/billing/orders/${encodeURIComponent(paymentOrder.orderId)}/userConfirmedTransfer`, {
        userConfirmedTransferAt: new Date().toISOString(),
      });
      setTransferConfirmedByUser(true);
    } catch (error: unknown) {
      if (
        toastBillingNetworkError(error, {
          surface: "OrderStatusPage",
          action: "confirm_transfer",
          orderId: paymentOrder.orderId,
          amount: paymentOrder.amount,
          status: paymentOrder.status,
        })
      ) {
        setPaymentError("Mạng có vấn đề, vui lòng thử lại");
      } else {
        logBillingUiError(error, {
          surface: "OrderStatusPage",
          action: "confirm_transfer",
          orderId: paymentOrder.orderId,
          amount: paymentOrder.amount,
          status: paymentOrder.status,
        });
        setPaymentError(error instanceof Error ? error.message : "Không ghi nhận được xác nhận chuyển khoản.");
      }
    } finally {
      setConfirmingTransfer(false);
    }
  }, [confirmingTransfer, paymentOrder]);

  const paymentExpiresAtMs = getPaymentExpiresAt(paymentOrder);
  const paymentTimeLeftMs = paymentExpiresAtMs ? Math.max(0, paymentExpiresAtMs - paymentNow) : PAYMENT_TIMEOUT_MS;
  const paymentElapsedOnPageMs = paymentNow - paymentPageOpenedAtRef.current;
  const paymentTimedOut = Boolean(
    paymentOrder?.status === "expired" ||
      (paymentOrder?.status === "pending" && paymentExpiresAtMs && paymentNow >= paymentExpiresAtMs),
  );
  const showTransferConfirmButton = Boolean(
    paymentOrder?.status === "pending" &&
      paymentElapsedOnPageMs >= TRANSFER_CONFIRM_DELAY_MS &&
      !transferConfirmedByUser &&
      !paymentTimedOut,
  );
  const showSlowPaymentHelp = Boolean(
    paymentOrder?.status === "pending" && paymentElapsedOnPageMs >= PAYMENT_HELP_DELAY_MS && !paymentTimedOut,
  );
  const transferDescription = paymentOrder?.description?.trim() || paymentOrder?.orderId || "";
  const hasHostedCheckout = Boolean(paymentOrder?.checkoutUrl);
  const isHostedPayosCheckout = paymentOrder?.provider?.toLowerCase() === "payos" && hasHostedCheckout;
  const paymentQrPayload = paymentOrder?.qrDataUrl?.trim() || "";
  const paymentQrImageSrc = isRenderableQrImageSrc(paymentQrPayload) ? paymentQrPayload : generatedQrDataUrl;
  const shouldRenderQrImage = Boolean(paymentQrImageSrc && paymentQrImageSrc !== failedQrImageSrc);
  const displayBankName = paymentOrder ? formatPaymentBankName(paymentOrder.bankName, paymentOrder.provider) : "";
  const displayBankAccount = paymentOrder ? getDisplayBankAccount(paymentOrder.bankAccount, paymentOrder.provider) : null;
  const bankAccountLabel = isHostedPayosCheckout ? "STK/Mã nhận PayOS" : "Số tài khoản";

  useEffect(() => {
    if (paymentMode) return;
    const nextRecentOrders = getOrders();
    const matchedOrder = params.orderId ? getOrderById(params.orderId) : getLatestOrder();

    setRecentOrders(nextRecentOrders);
    setOrder(matchedOrder);
    setIsBackendBacked(false);
    setBackendRawStatus(null);
    document.title = "Trạng thái đơn kit - Dear Our Future";

    if (user && matchedOrder) {
      const backendId = getBackendOrderId(matchedOrder.id);
      if (backendId) {
        getBackendOrder(backendId)
          .then((backendOrder) => {
            setOrder(mapBackendOrderToLocal(backendOrder, matchedOrder));
            setIsBackendBacked(true);
            setBackendRawStatus(backendOrder.status);
          })
          .catch(() => {
            // Backend fetch failed — keep showing local order data
          });
      }
    }
  }, [params.orderId, paymentMode, user]);

  // ─── Payment-polling mode (VB* orderId) ─────────────────────────────────

  if (paymentMode) {
    if (paymentLoading && !paymentOrder) {
      return (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-8 animate-spin text-app-accent" aria-hidden="true" />
            <p className="text-sm text-app-ink-muted">Đang tải trạng thái thanh toán...</p>
          </div>
        </div>
      );
    }

    if (paymentError && !paymentOrder) {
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
            <h1 className="font-serif text-[29px] font-bold text-app-ink">Không tải được đơn thanh toán</h1>
            <div
              role="alert"
              className="rounded-control border border-app-status-error/30 bg-app-status-error/10 px-4 py-3.5 text-[15px] text-app-ink"
            >
              {paymentError}
            </div>
            <Button
              type="button"
              size="lg"
              className="min-h-11 bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              onClick={() => params.orderId && void fetchPaymentOrder(params.orderId)}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Tải lại trang
            </Button>
          </div>
        </div>
      );
    }

    if (!paymentOrder) return null;

    if (successRedirecting || paymentOrder.status === "completed") {
      const isKitPayment = paymentOrder.purpose === "physical_order";
      return (
        <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
          <div className="max-w-[560px] rounded-card border border-app-line bg-app-surface p-8 text-center space-y-4">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-app-accent text-[var(--app-ink-on-accent)]">
              <CheckCircle2 className="size-8" aria-hidden="true" />
            </div>
            <h1 className="font-serif text-[26px] font-bold text-app-ink">
              {isKitPayment ? "Đơn kit đã thanh toán!" : "Plus đã kích hoạt!"}
            </h1>
            <p className="text-[15px] leading-relaxed text-app-ink-soft">
              {isKitPayment
                ? "Đơn kit đã được xác nhận thanh toán. Đang chuyển bạn về danh sách đơn."
                : "Đang chuyển bạn về trang gói để tiếp tục sử dụng Plus."}
            </p>
          </div>
        </div>
      );
    }

    if (paymentTimedOut || paymentOrder.status === "failed") {
      const isKitPayment = paymentOrder.purpose === "physical_order";
      return (
        <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
          <div className="max-w-[680px] space-y-5">
            <Link
              to={isKitPayment ? "/order" : "/billing/plan"}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {isKitPayment ? "Đặt kit" : "Gói và thanh toán"}
            </Link>

            <div className="rounded-card border border-app-status-error/30 bg-app-status-error/8 p-6 sm:p-8 space-y-4">
              <XCircle className="size-10 text-app-status-error" aria-hidden="true" />
              <h1 className="font-serif text-[26px] font-bold text-app-ink">Đơn hàng đã huỷ</h1>
              <p className="text-[15px] leading-relaxed text-app-ink-soft">
                {isKitPayment
                  ? `Đơn kit đã huỷ, không nhận được chuyển khoản. Nếu bạn đã chuyển khoản, liên hệ ${getSupportEmail()} để đội hỗ trợ kiểm tra.`
                  : `Đơn hàng đã huỷ, không nhận được chuyển khoản. Nếu bạn đã chuyển khoản, liên hệ ${getSupportEmail()} để đội hỗ trợ kiểm tra.`}
              </p>
              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <Button
                  type="button"
                  asChild
                  className="min-h-11 bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                >
                  <a href={createSupportMailto(paymentOrder.orderId, isKitPayment)}>
                    <Mail className="size-4" aria-hidden="true" />
                    Liên hệ hỗ trợ
                  </a>
                </Button>
                <Button type="button" variant="outline" asChild className="min-h-11">
                  <Link to="/billing/faq">Hỏi đáp thanh toán</Link>
                </Button>
                <Button type="button" variant="outline" onClick={() => window.location.reload()} className="min-h-11">
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Tải lại trang
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <header className="space-y-2">
          <Link
            to={paymentOrder.purpose === "physical_order" ? "/order" : "/billing/plan"}
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại
          </Link>
          <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
            Quét mã để chuyển khoản
          </h1>
          <p className="text-[15px] text-app-ink-muted">
            Giữ nguyên số tiền và nội dung. Hệ thống thường xác nhận trong 1-2 phút.
          </p>
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
          <section className="flex flex-col items-center gap-5 rounded-card border border-app-line bg-app-surface p-6">
            {shouldRenderQrImage ? (
              <div className="rounded-[14px] border border-app-line bg-white p-4">
                <img
                  src={paymentQrImageSrc ?? undefined}
                  alt={`QR chuyển khoản đơn ${paymentOrder.orderId}`}
                  className="h-[240px] w-[240px] object-contain sm:h-[260px] sm:w-[260px]"
                  onError={() => setFailedQrImageSrc(paymentQrImageSrc)}
                />
              </div>
            ) : (
              <div className="flex h-[260px] w-[260px] flex-col items-center justify-center rounded-[14px] border border-app-line bg-app-bg-subtle p-5 text-center text-app-ink-muted">
                <QrCode className="size-12 text-app-accent" aria-hidden="true" />
                <p className="mt-3 text-[14px] font-semibold text-app-ink">Đang tạo mã QR</p>
                <p className="mt-1 text-[12px] leading-relaxed">
                  Nếu mã chưa hiện, vui lòng dùng đúng số tiền và nội dung chuyển khoản bên cạnh.
                </p>
                {hasHostedCheckout ? (
                  <Button type="button" variant="outline" size="sm" className="mt-3" onClick={openHostedCheckout}>
                    <QrCode className="size-4" aria-hidden="true" />
                    Mở cổng thanh toán
                  </Button>
                ) : null}
              </div>
            )}

            <div className="space-y-1 text-center">
              <p className="font-serif text-[32px] font-extrabold leading-none tabular-nums text-app-ink">
                {formatCompactVnd(paymentOrder.amount)}
              </p>
              <p className="text-[14px] tabular-nums text-app-ink-muted">
                Đơn hàng sẽ huỷ trong {formatCountdown(paymentTimeLeftMs)}
              </p>
            </div>

            <div
              role="status"
              aria-live="polite"
              className="flex w-full items-start gap-2.5 rounded-control bg-app-accent-soft px-4 py-3 text-[14px] leading-relaxed text-app-ink"
            >
              <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-app-accent" aria-hidden="true" />
              <span>Đang chờ xác nhận chuyển khoản</span>
            </div>

            {isHostedPayosCheckout && shouldRenderQrImage ? (
              <Button type="button" variant="outline" onClick={openHostedCheckout}>
                <QrCode className="size-4" aria-hidden="true" />
                Mở cổng PayOS nếu quét không được
              </Button>
            ) : null}
          </section>

          <section className="min-w-0 space-y-4">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">Hoặc chuyển khoản tay</h2>

            <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
              <PaymentInfoRow
                label="Ngân hàng"
                value={displayBankName}
                copyValue={displayBankName}
                copyKey="bank"
                copiedKey={copiedPaymentField}
                onCopy={copyPaymentValue}
              />
              <PaymentInfoRow
                label={bankAccountLabel}
                value={displayBankAccount ?? "Quét QR hoặc mở cổng PayOS để lấy thông tin chuyển khoản chính xác"}
                copyValue={displayBankAccount}
                copyKey="account"
                copiedKey={copiedPaymentField}
                onCopy={copyPaymentValue}
              />
              <PaymentInfoRow
                label="Chủ tài khoản"
                value={paymentOrder.accountName}
                copyValue={paymentOrder.accountName}
                copyKey="name"
                copiedKey={copiedPaymentField}
                onCopy={copyPaymentValue}
              />
              <PaymentInfoRow
                label="Số tiền"
                value={formatCompactVnd(paymentOrder.amount)}
                copyValue={String(paymentOrder.amount)}
                copyKey="amount"
                copiedKey={copiedPaymentField}
                onCopy={copyPaymentValue}
              />
              <PaymentInfoRow
                label="Nội dung"
                value={transferDescription}
                copyValue={transferDescription}
                copyKey="description"
                copiedKey={copiedPaymentField}
                onCopy={copyPaymentValue}
                mono
              />
            </div>

            {paymentOrder.discount && paymentOrder.discount.discountAmount > 0 ? (
              <div className="rounded-control border border-app-accent/30 bg-app-accent-soft px-4 py-3 text-[14px]">
                <div className="flex items-center justify-between gap-3 text-app-ink-muted">
                  <span>Tạm tính trước giảm</span>
                  <span className="tabular-nums line-through">
                    {formatCompactVnd(paymentOrder.discount.originalAmount)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 font-semibold text-app-accent">
                  <span>{getDiscountDisplayLabel(paymentOrder.discount)}</span>
                  <span className="tabular-nums">-{formatCompactVnd(paymentOrder.discount.discountAmount)}</span>
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-2.5 rounded-control border border-app-status-warning/35 bg-app-status-warning/12 px-4 py-3 text-[14px] text-app-ink">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-app-status-warning" aria-hidden="true" />
              <span>
                <strong>Giữ nguyên nội dung chuyển khoản.</strong> Sai nội dung thì phải đối chiếu tay.
              </span>
            </div>

            {paymentError ? (
              <div
                role="alert"
                className="rounded-control border border-app-status-error/30 bg-app-status-error/10 p-3.5 text-[14px] text-app-status-error"
              >
                {paymentError}
              </div>
            ) : null}

            {showTransferConfirmButton ? (
              <div className="rounded-card border border-app-line bg-app-surface p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[14px] text-app-ink">
                  Đã chuyển khoản? Bấm để đội hỗ trợ thấy bạn đã xác nhận khi cần kiểm tra.
                </p>
                <Button
                  type="button"
                  onClick={handleUserConfirmedTransfer}
                  disabled={confirmingTransfer}
                  className="shrink-0 bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                >
                  {confirmingTransfer ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  )}
                  Tôi đã chuyển khoản xong
                </Button>
              </div>
            ) : null}

            {transferConfirmedByUser ? (
              <div className="rounded-control border border-app-accent/30 bg-app-accent-soft p-4 text-[14px] font-medium text-app-accent">
                Cảm ơn bạn! Chúng tôi đang xác nhận giao dịch (thường 1-2 phút).
              </div>
            ) : null}

            {showSlowPaymentHelp ? (
              <div className="rounded-card border border-app-status-warning/35 bg-app-status-warning/12 p-5 space-y-3">
                <h3 className="font-serif text-[18px] font-bold text-app-ink">Quá lâu chưa thấy phản hồi?</h3>
                <p className="text-[14px] leading-relaxed text-app-ink-soft">
                  {paymentOrder.purpose === "physical_order"
                    ? "Ngân hàng đôi khi chậm 3-5 phút. Nếu bạn đã chuyển và quá 10 phút trạng thái chưa được cập nhật:"
                    : "Ngân hàng đôi khi chậm 3-5 phút. Nếu bạn đã chuyển và quá 10 phút chưa nhận quyền:"}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <Button type="button" asChild variant="outline">
                    <a href={createSupportMailto(paymentOrder.orderId, paymentOrder.purpose === "physical_order")}>
                      <Mail className="size-4" aria-hidden="true" />
                      Liên hệ hỗ trợ
                    </a>
                  </Button>
                  <Button type="button" variant="outline" asChild>
                    <Link to="/billing/faq">Hỏi đáp thanh toán</Link>
                  </Button>
                  <Button type="button" variant="outline" onClick={() => window.location.reload()}>
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Tải lại trang
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="button" variant="outline" asChild>
                <Link to="/billing/faq">Hỏi đáp thanh toán</Link>
              </Button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ─── Physical kit order NOT FOUND state ─────────────────────────────────

  if (!order) {
    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <div className="max-w-[680px] space-y-5">
          <Link
            to="/order"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Đặt kit
          </Link>

          <div className="rounded-card border border-app-line bg-app-surface p-6 sm:p-8 space-y-4">
            <div className="flex size-12 items-center justify-center rounded-full bg-app-accent-soft text-app-accent">
              <ClipboardList className="size-6" aria-hidden="true" />
            </div>
            <h1 className="font-serif text-[26px] font-bold text-app-ink">
              {params.orderId ? "Không tìm thấy đơn kit" : "Chưa có đơn kit nào"}
            </h1>
            <p className="text-[15px] leading-relaxed text-app-ink-muted">
              {params.orderId
                ? `Mã đơn "${params.orderId}" không tồn tại hoặc chưa được lưu trên thiết bị này. Kiểm tra lại mã đơn hoặc tạo đơn kit mới.`
                : "Bạn chưa đặt đơn kit nào trên thiết bị này. Bạn có thể tạo đơn mới hoặc quay lại danh sách mục tiêu."}
            </p>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <Button
                type="button"
                size="lg"
                onClick={() => navigate("/order")}
                className="min-h-11 bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              >
                <Package className="size-4" aria-hidden="true" />
                Tạo đơn kit
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => navigate("/goals")}
                className="min-h-11 px-5"
              >
                Quay lại mục tiêu
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── Physical kit order tracking (mockup 43-trang-thai-don) ─────────────

  const isCancelled = backendRawStatus === "cancelled";
  const shouldShowPaymentCta = order.status === "pending" && !isCancelled;
  const visualTimelineStep = getOrderStatusStepIndex(order.status);
  const nextStatus = isBackendBacked ? null : getNextOrderStatus(order.status);
  const hasGoalLink = Boolean(order.goalId || (order.goalTitle.trim() && order.goalTitle !== UNLINKED_GOAL_TITLE));
  const hasKeywords = order.keywords.length > 0;
  const hasNote = order.note.trim().length > 0;
  const placedTimeText = formatPlacedTimestamp(order.createdAt);

  const refreshOrders = (fallbackOrder?: LocalOrder) => {
    const nextRecentOrders = getOrders();
    const matchedOrder = params.orderId ? getOrderById(params.orderId) : getLatestOrder();

    setRecentOrders(nextRecentOrders);
    setOrder(matchedOrder ?? fallbackOrder ?? null);
  };

  const handleAdvanceStatus = () => {
    if (!nextStatus) return;

    const updatedOrder = updateOrderStatus(order.id, nextStatus);
    if (!updatedOrder) return;
    refreshOrders(updatedOrder);
  };

  const handleCreateAnotherOrder = () => {
    if (order.goalId) {
      navigate("/order", { state: { goalId: order.goalId } });
      return;
    }

    navigate("/order");
  };

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
      <header className="space-y-1.5">
        <Link
          to="/order"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Đặt kit
        </Link>
        <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          {getStatusHeadline(order.status, isCancelled)}
        </h1>
        <p className="text-[15px] text-app-ink-muted">Đơn {order.id}</p>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-8">
        {/* Left column: Vertical timeline + Trong kit */}
        <div className="min-w-0 space-y-6">
          <section
            aria-label="Tiến trình đơn"
            className="rounded-card border border-app-line bg-app-surface p-6"
          >
            <ol className="flex flex-col">
              {ORDER_TIMELINE_STEPS.map((step, index) => {
                const isCompleted = !isCancelled && index < visualTimelineStep;
                const isCurrent = !isCancelled && index === visualTimelineStep;
                const isLast = index === ORDER_TIMELINE_STEPS.length - 1;
                const stepDescription =
                  index === 0 && placedTimeText ? placedTimeText : step.description;

                return (
                  <li key={step.status} className="flex gap-3.5">
                    <div className="flex flex-col items-center">
                      <span
                        className={
                          isCompleted
                            ? "flex size-[26px] shrink-0 items-center justify-center rounded-full bg-app-accent text-[var(--app-ink-on-accent)]"
                            : isCurrent
                              ? "size-[26px] shrink-0 rounded-full border-[7px] border-app-accent bg-app-surface"
                              : "size-[26px] shrink-0 rounded-full border-2 border-app-line bg-app-surface"
                        }
                        aria-hidden="true"
                      >
                        {isCompleted ? <Check className="size-3.5" strokeWidth={2.8} /> : null}
                      </span>
                      {!isLast ? (
                        <span
                          className={`w-[2px] flex-1 min-h-[28px] ${isCompleted ? "bg-app-accent" : "bg-app-line"}`}
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>

                    <div className={isLast ? "pt-0.5" : "pb-5 pt-0.5"}>
                      <p
                        className={`text-[15px] leading-snug ${
                          isCompleted || isCurrent ? "font-bold text-app-ink" : "font-medium text-app-ink-muted"
                        }`}
                      >
                        {getOrderStatusLabel(step.status)}
                      </p>
                      {stepDescription ? (
                        <p className="mt-0.5 text-[13px] leading-relaxed text-app-ink-muted">{stepDescription}</p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>

            {isCancelled ? (
              <div className="mt-4 rounded-control border border-app-status-error/30 bg-app-status-error/10 p-4">
                <p className="text-[14px] font-semibold text-app-status-error">Đơn này đã bị huỷ.</p>
                <p className="mt-1 text-[13px] text-app-ink-soft">
                  Bạn có thể tạo đơn mới nếu vẫn muốn đặt kit.
                </p>
              </div>
            ) : null}

            {demoMode && !isBackendBacked && !isCancelled ? (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-app-line pt-4">
                <p className="text-[13px] text-app-ink-muted">
                  {nextStatus
                    ? `Bản demo trên thiết bị · Bước tiếp theo: ${getOrderStatusLabel(nextStatus)}`
                    : "Đơn đã ở bước cuối cùng trên thiết bị này."}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!nextStatus}
                  onClick={handleAdvanceStatus}
                >
                  {nextStatus ? "Chuyển sang bước tiếp theo" : "Đã hoàn tất"}
                </Button>
              </div>
            ) : null}
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">Trong kit</h2>

            <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
              {order.lines && order.lines.length > 0 ? (
                <>
                  {order.lines.map((line) => (
                    <div
                      key={`${line.itemId}-${line.qty}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 text-[15px]"
                    >
                      <span className="font-medium text-app-ink">
                        {line.label}
                        {line.qty > 1 ? ` × ${line.qty}` : ""}
                      </span>
                      <span className="shrink-0 tabular-nums text-app-ink-muted">{formatVnd(line.lineTotalVnd)}</span>
                    </div>
                  ))}
                  {INCLUDED_DOCS.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-[15px]">
                      <span className="font-medium text-app-ink">{doc.label}</span>
                      <span className="shrink-0 text-app-ink-muted">Tặng</span>
                    </div>
                  ))}
                </>
              ) : (
                <div className="px-5 py-4 text-[14px] text-app-ink-muted">
                  Đơn này được tạo từ phiên bản trước. Vui lòng liên hệ shop để xác nhận chi tiết và giá.
                </div>
              )}

              {order.discount && order.discount.discountAmount > 0 ? (
                <div className="flex items-center justify-between gap-4 px-5 py-3.5 text-[15px] font-medium text-app-accent">
                  <span>{getDiscountDisplayLabel(order.discount)}</span>
                  <span className="shrink-0 tabular-nums">-{formatVnd(order.discount.discountAmount)}</span>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-4 px-5 py-3.5 text-[15px]">
                <span className="font-medium text-app-ink">Phí giao hàng</span>
                <span className="shrink-0 tabular-nums text-app-ink-muted">
                  {typeof order.shippingVnd === "number" && order.shippingVnd > 0 ? formatVnd(order.shippingVnd) : "Báo sau"}
                </span>
              </div>

              {typeof order.totalVnd === "number" && order.totalVnd > 0 ? (
                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <span className="text-[15px] font-bold text-app-ink">Tổng đơn</span>
                  <span className="font-serif text-[20px] font-bold tabular-nums text-app-ink">
                    {formatVnd(order.totalVnd)}
                  </span>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        {/* Right column: Payment CTA (if pending) + Giao tới + Từ khóa + Đơn gần đây */}
        <aside className="min-w-0 space-y-5">
          {shouldShowPaymentCta ? (
            <KitPaymentCta order={order} user={user} demoMode={demoMode} navigate={navigate} />
          ) : null}

          <section className="rounded-card border border-app-line bg-app-surface p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">Giao tới</h2>
            <div className="space-y-1 text-[14px] leading-relaxed">
              <p className="text-[15px] font-semibold text-app-ink">{order.fullName}</p>
              <p className="text-app-ink-muted">{order.phone || "Chưa bổ sung số điện thoại"}</p>
              {order.email ? <p className="break-all text-app-ink-muted">{order.email}</p> : null}
              <p className="text-app-ink-muted">{order.shippingAddress}</p>
            </div>

            {hasNote ? <p className="text-[14px] leading-relaxed text-app-ink-muted">{order.note}</p> : null}

            {hasGoalLink ? (
              <p className="border-t border-app-line pt-3 text-[13px] text-app-ink-muted">
                Mục tiêu: <span className="font-semibold text-app-ink">{order.goalTitle}</span>
              </p>
            ) : null}

            <Button type="button" variant="outline" className="min-h-11 w-full" onClick={handleCreateAnotherOrder}>
              {hasGoalLink ? "Tạo thêm kit từ mục tiêu này" : "Tạo đơn mới"}
            </Button>
          </section>

          {hasKeywords ? (
            <section className="rounded-card border border-app-line bg-app-surface p-5 sm:p-6 space-y-3">
              <h3 className="font-serif text-[18px] font-bold text-app-ink">Từ khóa in trên kit</h3>
              <div className="flex flex-wrap gap-2">
                {order.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded-full border border-app-line bg-app-bg-subtle px-3 py-1 text-[13px] font-medium text-app-ink"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          {recentOrders.length > 1 ? (
            <section className="rounded-card border border-app-line bg-app-surface p-5 space-y-3">
              <h3 className="font-serif text-[18px] font-bold text-app-ink">Đơn gần đây</h3>
              <div className="space-y-2">
                {recentOrders.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`w-full rounded-control border px-3.5 py-3 text-left transition-colors ${
                      item.id === order.id
                        ? "border-app-accent bg-app-accent-soft/50"
                        : "border-app-line bg-app-surface hover:bg-app-bg-subtle"
                    }`}
                    onClick={() => navigate(`/order-status/${item.id}`)}
                  >
                    <p className="truncate text-[14px] font-semibold text-app-ink">
                      {item.goalTitle || `Đơn ${item.id}`}
                    </p>
                    <p className="mt-0.5 text-[12px] text-app-ink-muted">
                      {getOrderStatusLabel(item.status)}
                      {typeof item.totalVnd === "number" && item.totalVnd > 0 ? ` · ${formatVnd(item.totalVnd)}` : ""}
                      {" · "}
                      {formatCalendarDate(item.createdAt, "vi-VN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function KitPaymentCta({
  order,
  user,
  demoMode,
  navigate,
}: {
  order: LocalOrder;
  user: { uid: string; email?: string | null; emailVerified?: boolean } | null;
  demoMode: boolean;
  navigate: (path: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const backendOrderId = getBackendOrderId(order.id);

  const handleCreatePayment = useCallback(async () => {
    if (!backendOrderId || creating) return;
    setCreating(true);
    setPaymentError(null);
    try {
      const session: KitPaymentSessionResponse = await createKitPaymentSession(backendOrderId);
      navigate(`/order-status/${session.paymentOrderId}`);
    } catch (error: unknown) {
      if (
        toastBillingNetworkError(error, {
          surface: "OrderStatusPage",
          action: "create_kit_payment",
          orderId: backendOrderId,
        })
      ) {
        setPaymentError("Mạng có vấn đề, vui lòng thử lại");
      } else {
        logBillingUiError(error, {
          surface: "OrderStatusPage",
          action: "create_kit_payment",
          orderId: backendOrderId,
        });
        setPaymentError(error instanceof Error ? error.message : "Không tạo được phiên thanh toán.");
      }
    } finally {
      setCreating(false);
    }
  }, [backendOrderId, creating, navigate]);

  const canPayOnline = Boolean(user && backendOrderId);
  const showLocalOnly = demoMode || !user || !backendOrderId;

  return (
    <section className="rounded-card border border-app-accent/30 bg-app-surface p-5 sm:p-6 space-y-3.5">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 font-serif text-[18px] font-bold text-app-ink">
          <QrCode className="size-4 text-app-accent" aria-hidden="true" />
          Thanh toán đơn kit
        </h2>
        <p className="text-[13px] leading-relaxed text-app-ink-muted">
          Hoàn tất thanh toán để đội Dear Our Future xác nhận và chuẩn bị kit của bạn.
        </p>
      </div>

      {typeof order.totalVnd === "number" && order.totalVnd > 0 ? (
        <div className="rounded-control border border-app-line bg-app-bg-subtle px-3.5 py-2.5 text-[14px]">
          {order.discount && order.discount.discountAmount > 0 ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-3 text-app-ink-muted">
                <span>Tạm tính</span>
                <span className="tabular-nums line-through">{formatVnd(order.discount.originalAmount)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 font-medium text-app-accent">
                <span>{getDiscountDisplayLabel(order.discount)}</span>
                <span className="tabular-nums">-{formatVnd(order.discount.discountAmount)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-app-line pt-1.5 font-bold text-app-ink">
                <span>Tổng thanh toán</span>
                <span className="tabular-nums">{formatVnd(order.totalVnd)}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-app-ink-muted">Tổng đơn</span>
              <span className="font-bold tabular-nums text-app-ink">{formatVnd(order.totalVnd)}</span>
            </div>
          )}
        </div>
      ) : null}

      {showLocalOnly ? (
        <div className="rounded-control border border-app-status-warning/35 bg-app-status-warning/12 p-3 text-[13px] leading-relaxed text-app-ink">
          {!user
            ? "Đăng nhập để tạo QR thanh toán trực tuyến cho đơn kit."
            : "Đơn kit đang đồng bộ lên máy chủ. QR thanh toán trực tuyến sẽ khả dụng sau khi đồng bộ hoàn tất."}
        </div>
      ) : (
        <Button
          type="button"
          size="lg"
          className="min-h-11 w-full bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
          onClick={handleCreatePayment}
          disabled={creating || !canPayOnline}
        >
          {creating ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <QrCode className="size-4" aria-hidden="true" />
          )}
          {creating ? "Đang tạo QR..." : "Thanh toán ngay / Xem mã QR"}
        </Button>
      )}

      {paymentError ? (
        <div
          role="alert"
          className="rounded-control border border-app-status-error/30 bg-app-status-error/10 p-3 text-[13px] text-app-status-error"
        >
          {paymentError}
        </div>
      ) : null}
    </section>
  );
}

function PaymentInfoRow({
  label,
  value,
  copyValue,
  copyKey,
  copiedKey,
  onCopy,
  mono,
}: {
  label: string;
  value: string;
  copyValue?: string | null;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (value: string, key: string) => void;
  mono?: boolean;
}) {
  const canCopy = Boolean(copyValue);
  const copied = canCopy && copiedKey === copyKey;

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
      <span className="shrink-0 text-[14px] text-app-ink-muted">{label}</span>
      <div className="flex min-w-0 items-center justify-end gap-2">
        <span
          className={`min-w-0 select-all break-all text-right text-[15px] font-semibold text-app-ink ${mono ? "font-mono" : ""}`}
        >
          {value}
        </span>
        {canCopy ? (
          <button
            type="button"
            onClick={() => copyValue && onCopy(copyValue, copyKey)}
            aria-label={`Sao chép ${label}`}
            className="flex size-8 shrink-0 items-center justify-center rounded-control text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink"
          >
            {copied ? (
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
