import { CalendarCheck, MapPin } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/app/components/ui/alert-dialog";
import { Button } from "@/app/components/ui/button";
import { isRealMode } from "@/app/utils/app-mode";
import { ENV_DISCOUNT_PERCENT } from "@/app/utils/billing-pricing";
import { BillingDiscountSection } from "@/features/billing/BillingDiscountSection";
import type { DiscountInfo } from "@/features/billing/useCouponValidation";
import { useOrderCatalog } from "@/features/order/hooks/useOrderCatalog";
import {
  buildOrderLines,
  calcShipping,
  calcSubtotal,
  calcTotal,
  formatVnd,
  type OrderDraft,
} from "@/features/order/lib/pricing";
import { type ValidateErrorKey, validateOrderDraft } from "@/features/order/lib/validators";
import {
  createLocalOrder,
  type LocalOrderDiscount,
  updateLocalOrder,
} from "@/features/order/storage/order";
import { apiClient, isRateLimitError } from "@/lib/api/apiClient";
import { saveOrderLink } from "@/lib/api/orderLinkStore";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { createOrder } from "@/services/orderService";

import { FrameSizePicker } from "../components/FrameSizePicker";
import { NotesField, type NotesFieldValue, parseKeywordsInput } from "../components/NotesField";
import { OrderSummary } from "../components/OrderSummary";
import { ShippingForm, type ShippingFormValue } from "../components/ShippingForm";
import { StickerAddon } from "../components/StickerAddon";
import { ThemePicker } from "../components/ThemePicker";

interface OrderSaleEventInfo {
  active: boolean;
  id?: string;
  code?: string;
  name?: string;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
  discountAmount?: number;
  originalAmount?: number;
  finalAmount?: number;
}

function safeFinalAmount(originalAmount: number, discountAmount: number): number {
  return discountAmount > 0 ? Math.max(originalAmount - discountAmount, 1000) : originalAmount;
}

function discountAmountFromInfo(discount: DiscountInfo | null, originalAmount: number): number {
  if (!discount || originalAmount <= 0) return 0;
  if (discount.minAmount !== undefined && originalAmount < discount.minAmount) return 0;
  if (discount.discountType === "percentage" && Number.isFinite(discount.discountValue)) {
    return Math.round((originalAmount * (discount.discountValue ?? 0)) / 100);
  }
  if (discount.discountType === "fixed" && Number.isFinite(discount.discountValue)) {
    return Math.min(discount.discountValue ?? 0, originalAmount);
  }
  if (Number.isFinite(discount.discountPercent)) {
    return Math.round((originalAmount * (discount.discountPercent ?? 0)) / 100);
  }
  return Number.isFinite(discount.discountAmount) ? Math.max(0, discount.discountAmount ?? 0) : 0;
}

function discountAmountFromSaleEvent(saleEvent: OrderSaleEventInfo | null, originalAmount: number): number {
  if (!saleEvent?.active || originalAmount <= 0) return 0;
  if (Number.isFinite(saleEvent.discountAmount)) return Math.max(0, saleEvent.discountAmount ?? 0);
  if (saleEvent.discountType === "percentage" && Number.isFinite(saleEvent.discountValue)) {
    return Math.round((originalAmount * (saleEvent.discountValue ?? 0)) / 100);
  }
  if (saleEvent.discountType === "fixed" && Number.isFinite(saleEvent.discountValue)) {
    return Math.min(saleEvent.discountValue ?? 0, originalAmount);
  }
  return 0;
}

function buildCouponOrderDiscount(discount: DiscountInfo | null, originalAmount: number): LocalOrderDiscount | undefined {
  const discountAmount = discountAmountFromInfo(discount, originalAmount);
  if (!discount || discountAmount <= 0 || originalAmount - discountAmount < 1000) return undefined;
  return {
    source: "coupon",
    discountCode: discount.discountCode,
    discountId: discount.discountId,
    discountName: discount.discountName,
    discountPercent: discount.discountPercent,
    discountType: discount.discountType,
    discountAmount,
    originalAmount,
    finalAmount: safeFinalAmount(originalAmount, discountAmount),
  };
}

function buildSaleOrderDiscount(saleEvent: OrderSaleEventInfo | null, originalAmount: number): LocalOrderDiscount | undefined {
  const discountAmount = discountAmountFromSaleEvent(saleEvent, originalAmount);
  if (!saleEvent?.active || discountAmount <= 0) return undefined;
  return {
    source: "sale_event",
    discountCode: saleEvent.code,
    discountId: saleEvent.id,
    discountName: saleEvent.name,
    discountPercent: saleEvent.discountType === "percentage" ? saleEvent.discountValue : undefined,
    discountType: saleEvent.discountType,
    discountAmount,
    originalAmount,
    finalAmount: saleEvent.finalAmount ?? safeFinalAmount(originalAmount, discountAmount),
  };
}

function buildEnvFallbackDiscount(hasSaleEvent: boolean, originalAmount: number): LocalOrderDiscount | undefined {
  if (hasSaleEvent || !ENV_DISCOUNT_PERCENT || originalAmount <= 0) return undefined;
  const discountAmount = Math.round((originalAmount * ENV_DISCOUNT_PERCENT) / 100);
  if (discountAmount <= 0) return undefined;
  return {
    source: "env_fallback",
    discountPercent: ENV_DISCOUNT_PERCENT,
    discountType: "percentage",
    discountAmount,
    originalAmount,
    finalAmount: safeFinalAmount(originalAmount, discountAmount),
  };
}

function pickBestOrderDiscount(
  coupon: LocalOrderDiscount | undefined,
  automatic: LocalOrderDiscount | undefined,
): LocalOrderDiscount | undefined {
  if (!coupon) return automatic;
  if (!automatic) return coupon;
  return coupon.discountAmount >= automatic.discountAmount ? coupon : automatic;
}

function mapSaleEventForDiscountSection(saleEvent: OrderSaleEventInfo | null) {
  if (!saleEvent?.active) return null;
  return {
    name: saleEvent.name ?? "Ưu đãi đang áp dụng",
    discountPercent: saleEvent.discountType === "percentage" ? saleEvent.discountValue : undefined,
    discountValue: saleEvent.discountType === "fixed" ? saleEvent.discountValue : undefined,
    discountType: saleEvent.discountType,
    discountAmount: saleEvent.discountAmount,
    finalAmount: saleEvent.finalAmount,
  };
}

const FIELD_LABELS: Record<ValidateErrorKey, string> = {
  frame: "kích thước khung",
  themes: "set ảnh chủ đề",
  sticker: "sticker",
  fullName: "họ tên",
  email: "email",
  phone: "số điện thoại",
  shippingAddress: "địa chỉ",
  catalog: "sản phẩm",
};

export function OrderPage() {
  const navigate = useNavigate();
  const { catalog, isLoading, isFromFallback } = useOrderCatalog();
  const [draft, setDraft] = useState<OrderDraft>({
    frameItemId: null,
    themeItemIds: [],
    stickerSelection: null,
  });
  const [shipping, setShipping] = useState<ShippingFormValue>({
    fullName: "",
    email: "",
    phone: "",
    shippingAddress: "",
    goalId: null,
    goalTitle: "",
  });
  const [notes, setNotes] = useState<NotesFieldValue>({ keywords: [], note: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingLocalOrderId, setPendingLocalOrderId] = useState<string | null>(null);
  const [touched, setTouched] = useState<Partial<Record<ValidateErrorKey, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState<DiscountInfo | null>(null);
  const [saleEvent, setSaleEvent] = useState<OrderSaleEventInfo | null>(null);
  const submittingRef = useRef(false);
  const submittedSuccessRef = useRef(false);
  const latestKeywordsRawRef = useRef<string | null>(null);

  const { user } = useAuthContext();
  const emailVerified = isRealMode() ? (user?.emailVerified ?? false) : true;

  const frames = useMemo(() => catalog.filter((i) => i.type === "frame"), [catalog]);
  const themes = useMemo(() => catalog.filter((i) => i.type === "theme"), [catalog]);
  const sticker = useMemo(() => catalog.find((i) => i.type === "sticker") ?? null, [catalog]);

  const lines = useMemo(() => buildOrderLines(draft, catalog), [draft, catalog]);
  const subtotal = calcSubtotal(lines);
  const shippingCost = calcShipping(draft);
  const total = calcTotal(subtotal, shippingCost);
  const couponOrderDiscount = buildCouponOrderDiscount(couponDiscount, total);
  const saleOrderDiscount = buildSaleOrderDiscount(saleEvent, total);
  const envFallbackDiscount = buildEnvFallbackDiscount(Boolean(saleOrderDiscount), total);
  const orderDiscount = pickBestOrderDiscount(couponOrderDiscount, saleOrderDiscount ?? envFallbackDiscount);
  const orderTotal = orderDiscount?.finalAmount ?? total;
  const discountSectionSaleEvent = mapSaleEventForDiscountSection(saleEvent);
  const validation = validateOrderDraft({ draft, shipping, catalog });

  useEffect(() => {
    if (!Number.isFinite(total) || total <= 0) {
      setSaleEvent(null);
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams({ purpose: "physical_order", amount: String(total) });

    apiClient
      .get<OrderSaleEventInfo & { active: boolean }>(`/billing/active-sale-event?${params.toString()}`)
      .then((data) => {
        if (cancelled) return;
        setSaleEvent(data.active ? data : null);
      })
      .catch(() => {
        if (!cancelled) setSaleEvent(null);
      });

    return () => {
      cancelled = true;
    };
  }, [total]);

  function shouldShowError(key: ValidateErrorKey): boolean {
    return submitAttempted || Boolean(touched[key]);
  }

  function markTouched(key: ValidateErrorKey) {
    setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  const errorMap = validation.ok ? {} : validation.errors;
  const visibleShippingErrors = (Object.keys(errorMap) as ValidateErrorKey[])
    .filter((k) => ["fullName", "email", "phone", "shippingAddress"].includes(k))
    .filter((k) => shouldShowError(k))
    .reduce<Partial<Record<keyof ShippingFormValue, string>>>((acc, k) => {
      acc[k as keyof ShippingFormValue] = errorMap[k];
      return acc;
    }, {});

  const missingFields = !validation.ok
    ? (Object.keys(validation.errors) as ValidateErrorKey[]).map((k) => FIELD_LABELS[k])
    : [];

  const selectedFrame = frames.find((f) => f.itemId === draft.frameItemId) ?? null;
  const selectedThemes = themes.filter((t) => draft.themeItemIds.includes(t.itemId));
  const selectedSticker = draft.stickerSelection ? sticker : null;

  function extractApiErrorMessage(err: unknown): string {
    if (isRateLimitError(err)) {
      return "Hệ thống đang bận, vui lòng thử lại sau giây lát.";
    }
    const e = err as { status?: number; message?: unknown };
    if (e.status === 401 || e.status === 403) {
      return "Bạn không có quyền hoặc phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    }
    if (e.status !== undefined && e.status >= 500) {
      return "Máy chủ đang gặp sự cố. Đơn của bạn đã được lưu cục bộ, có thể thử lại sau.";
    }
    if (e.message && typeof e.message === "string" && e.message.length < 80 && e.status !== undefined) {
      return e.message;
    }
    return "Không thể gửi đơn lên máy chủ. Vui lòng thử lại.";
  }

  const handleCouponChange = useCallback((discount: DiscountInfo | null) => {
    setCouponDiscount(discount);
    try {
      if (discount?.discountCode) {
        sessionStorage.setItem("order:couponCode", discount.discountCode);
      } else {
        sessionStorage.removeItem("order:couponCode");
      }
    } catch {
      // noop: sessionStorage can be unavailable in private/embedded browsers.
    }
  }, []);

  function resolveCurrentKeywords(): string[] {
    if (latestKeywordsRawRef.current !== null) {
      return parseKeywordsInput(latestKeywordsRawRef.current);
    }
    return notes.keywords;
  }

  function buildLocalOrderInput(keywords: string[]) {
    return {
      lines,
      subtotalVnd: subtotal,
      shippingVnd: shippingCost,
      totalVnd: orderTotal,
      discount: orderDiscount,
      fullName: shipping.fullName,
      email: shipping.email,
      phone: shipping.phone,
      shippingAddress: shipping.shippingAddress,
      goalId: shipping.goalId,
      goalTitle: shipping.goalTitle,
      keywords,
      note: notes.note,
    };
  }

  function buildOrderPayload(keywords: string[]) {
    return {
      itemIds: [...(draft.frameItemId ? [draft.frameItemId] : []), ...draft.themeItemIds],
      sticker: draft.stickerSelection,
      fullName: shipping.fullName,
      email: shipping.email,
      phone: shipping.phone,
      shippingAddress: shipping.shippingAddress,
      goalId: shipping.goalId,
      goalTitle: shipping.goalTitle,
      keywords,
      note: notes.note,
      ...(couponDiscount?.discountCode ? { couponCode: couponDiscount.discountCode } : {}),
    };
  }

  function isOfflineError(err: unknown): boolean {
    return (err as { status?: number }).status === undefined;
  }

  function handleBackendError(err: unknown) {
    setSubmitError(extractApiErrorMessage(err));
    setSubmitting(false);
    submittingRef.current = false;
    setShowConfirmDialog(false);
  }

  function navigateToOrderStatus(orderId: string) {
    navigate(`/order-status/${orderId}`);
  }

  function handlePlaceOrder() {
    if (submittingRef.current || submittedSuccessRef.current) return;
    if (!validation.ok) {
      setSubmitAttempted(true);
      return;
    }
    setSubmitError(null);

    if (!emailVerified) {
      setSubmitError(
        "Email của bạn chưa được xác thực. Vui lòng kiểm tra hộp thư và xác thực email trước khi đặt đơn.",
      );
      return;
    }

    setShowConfirmDialog(true);
  }

  async function handleConfirmSubmit() {
    if (submittingRef.current || submittedSuccessRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    const resolvedKeywords = resolveCurrentKeywords();
    const localInput = buildLocalOrderInput(resolvedKeywords);

    let order: ReturnType<typeof createLocalOrder>;
    try {
      if (pendingLocalOrderId) {
        order = updateLocalOrder(pendingLocalOrderId, localInput) ?? createLocalOrder(localInput);
      } else {
        order = createLocalOrder(localInput);
      }
    } catch {
      setSubmitError("Không thể tạo đơn lúc này. Vui lòng thử lại.");
      setSubmitting(false);
      submittingRef.current = false;
      setShowConfirmDialog(false);
      return;
    }

    if (order.id !== pendingLocalOrderId) {
      setPendingLocalOrderId(order.id);
    }

    const payload = buildOrderPayload(resolvedKeywords);
    try {
      const backendOrder = await createOrder(payload);
      saveOrderLink(order.id, backendOrder.id);
      submittedSuccessRef.current = true;
      setSubmittedSuccess(true);
      setSubmitting(false);
      submittingRef.current = false;
      setShowConfirmDialog(false);
      toast.success("Đặt đơn thành công!");
      setTimeout(() => navigateToOrderStatus(order.id), 600);
    } catch (err: unknown) {
      if (isOfflineError(err)) {
        submittedSuccessRef.current = true;
        setSubmittedSuccess(true);
        setSubmitting(false);
        submittingRef.current = false;
        setShowConfirmDialog(false);
        toast.info("Đơn đã được lưu cục bộ. Sẽ tự động đồng bộ khi có kết nối mạng.");
        setTimeout(() => navigateToOrderStatus(order.id), 400);
        return;
      }
      handleBackendError(err);
    }
  }

  async function retryBackendSync() {
    if (!pendingLocalOrderId || submittingRef.current || submittedSuccessRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    const resolvedKeywords = resolveCurrentKeywords();
    const localInput = buildLocalOrderInput(resolvedKeywords);
    updateLocalOrder(pendingLocalOrderId, localInput);

    const payload = buildOrderPayload(resolvedKeywords);
    try {
      const backendOrder = await createOrder(payload);
      saveOrderLink(pendingLocalOrderId, backendOrder.id);
      submittedSuccessRef.current = true;
      setSubmittedSuccess(true);
      setSubmitting(false);
      submittingRef.current = false;
      navigateToOrderStatus(pendingLocalOrderId);
    } catch (err: unknown) {
      if (isOfflineError(err)) {
        submittedSuccessRef.current = true;
        setSubmittedSuccess(true);
        setSubmitting(false);
        submittingRef.current = false;
        navigateToOrderStatus(pendingLocalOrderId);
        return;
      }
      handleBackendError(err);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pb-40 pt-5 lg:px-12 lg:pb-16 lg:pt-8">
      <header className="space-y-1.5">
        <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Đặt kit vision board
        </h1>
        <p className="text-[15px] text-app-ink-muted">Khung gỗ, ảnh và sticker được đóng gói gửi tận nhà.</p>
      </header>

      {isFromFallback ? (
        <div className="mt-4 rounded-control border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] px-4 py-2.5 text-[13px] text-app-ink">
          Đang dùng giá đã lưu — vui lòng kiểm tra lại trước khi đặt.
        </div>
      ) : null}

      <section className="mt-6 grid items-start gap-7 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        {/* Left column: 4 clean numbered sections matching mockup 42 */}
        <div className="min-w-0 space-y-8">
          <section id="step-1" className="space-y-3">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">1. Chọn khung</h2>
            {isLoading ? (
              <CatalogSkeleton />
            ) : (
              <FrameSizePicker
                frames={frames}
                selected={draft.frameItemId}
                onChange={(id) => {
                  setDraft((d) => ({ ...d, frameItemId: id }));
                  markTouched("frame");
                }}
              />
            )}
            {shouldShowError("frame") && !validation.ok && validation.errors.frame ? (
              <p role="alert" className="text-[13px] font-medium text-app-status-error">
                {validation.errors.frame}
              </p>
            ) : null}
          </section>

          <section id="step-2" className="space-y-3">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">2. Chọn set ảnh</h2>
            {isLoading ? (
              <CatalogSkeleton />
            ) : (
              <ThemePicker
                themes={themes}
                selected={draft.themeItemIds}
                onChange={(ids) => {
                  setDraft((d) => ({ ...d, themeItemIds: ids }));
                  markTouched("themes");
                }}
              />
            )}
            {shouldShowError("themes") && !validation.ok && validation.errors.themes ? (
              <p role="alert" className="text-[13px] font-medium text-app-status-error">
                {validation.errors.themes}
              </p>
            ) : null}
          </section>

          <section id="step-3" className="space-y-3">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">3. Sticker</h2>
            <StickerAddon
              sticker={sticker}
              value={draft.stickerSelection}
              onChange={(v) => setDraft((d) => ({ ...d, stickerSelection: v }))}
            />
          </section>

          <section id="step-4" className="space-y-4">
            <h2 className="font-serif text-[20px] font-bold text-app-ink">4. Giao tới đâu?</h2>
            <ShippingForm
              value={shipping}
              onChange={(next) => {
                setShipping(next);
                if (next.fullName !== shipping.fullName) markTouched("fullName");
                if (next.email !== shipping.email) markTouched("email");
                if (next.phone !== shipping.phone) markTouched("phone");
                if (next.shippingAddress !== shipping.shippingAddress) markTouched("shippingAddress");
              }}
              errors={visibleShippingErrors}
            />
            <div id="step-5" className="pt-1">
              <NotesField
                value={notes}
                onChange={(next) => {
                  latestKeywordsRawRef.current = null;
                  setNotes(next);
                }}
                onKeywordsRawChange={(raw) => {
                  latestKeywordsRawRef.current = raw;
                }}
              />
            </div>
          </section>

          {/* Mobile inline summary + coupon above sticky CTA matching mobile/42-dat-kit.png */}
          <div className="space-y-4 lg:hidden">
            <OrderSummary
              lines={lines}
              subtotalVnd={subtotal}
              shippingVnd={shippingCost}
              totalVnd={orderTotal}
              discount={orderDiscount}
              isSubmittable={validation.ok}
              isSubmitting={submitting || submittedSuccess}
              missingFields={missingFields}
              onSubmit={handlePlaceOrder}
              selectedFrame={selectedFrame}
              selectedThemes={selectedThemes}
              selectedSticker={selectedSticker}
              submitError={submitError}
              canRetry={Boolean(pendingLocalOrderId)}
              onRetry={retryBackendSync}
              hideSubmitButton
            />
            <BillingDiscountSection
              originalAmount={total}
              purpose="physical_order"
              saleEvent={discountSectionSaleEvent}
              onCouponChange={handleCouponChange}
            />
          </div>
        </div>

        {/* Desktop sticky summary column */}
        <div className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
          <OrderSummary
            lines={lines}
            subtotalVnd={subtotal}
            shippingVnd={shippingCost}
            totalVnd={orderTotal}
            discount={orderDiscount}
            isSubmittable={validation.ok}
            isSubmitting={submitting || submittedSuccess}
            missingFields={missingFields}
            onSubmit={handlePlaceOrder}
            selectedFrame={selectedFrame}
            selectedThemes={selectedThemes}
            selectedSticker={selectedSticker}
            submitError={submitError}
            canRetry={Boolean(pendingLocalOrderId)}
            onRetry={retryBackendSync}
          />
          <BillingDiscountSection
            originalAmount={total}
            purpose="physical_order"
            saleEvent={discountSectionSaleEvent}
            onCouponChange={handleCouponChange}
          />
        </div>
      </section>

      {/* Mobile sticky bar flush above the 71px bottom tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(71px+env(safe-area-inset-bottom))] z-30 border-t border-app-line bg-app-surface/95 px-5 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-[1192px] items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-serif text-[20px] font-bold leading-tight tabular-nums text-app-ink">
              {formatVnd(orderTotal)}
            </div>
            <div className="truncate text-[12px] text-app-ink-muted">
              {!validation.ok && missingFields.length > 0
                ? `Còn thiếu: ${missingFields.slice(0, 2).join(", ")}${missingFields.length > 2 ? `, +${missingFields.length - 2}` : ""}`
                : "Chưa gồm phí giao"}
            </div>
          </div>
          <Button
            type="button"
            size="lg"
            className="min-h-11 shrink-0 bg-app-accent px-5 text-[15px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-60"
            disabled={submitting || submittedSuccess}
            onClick={handlePlaceOrder}
          >
            {submitting || submittedSuccess ? "Đang gửi..." : validation.ok ? "Đặt đơn" : "Kiểm tra lại"}
          </Button>
        </div>
        {submitError ? (
          <div className="mx-auto mt-2 flex items-center justify-between gap-2 rounded-control border border-app-status-error/40 bg-[var(--app-status-error-soft)] px-3 py-2">
            <p className="text-[12px] font-medium text-app-status-error">{submitError}</p>
            {pendingLocalOrderId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={retryBackendSync}
                disabled={submitting || submittedSuccess}
                className="shrink-0"
              >
                Thử lại
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Confirm Order Dialog (dark-mode safe tokens, scrollable on small viewports) */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent className="max-h-[calc(100dvh-2rem)] max-w-[440px] overflow-y-auto rounded-card border border-app-line bg-app-surface p-6 shadow-app-lg">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <AlertDialogTitle className="font-serif text-[22px] font-bold text-app-ink">
                Xác nhận đặt đơn
              </AlertDialogTitle>
              <AlertDialogDescription className="text-[14px] leading-relaxed text-app-ink-muted">
                Vui lòng kiểm tra kỹ thông tin — đơn hàng sẽ được gửi đi và không thể thay đổi sau khi xác nhận.
              </AlertDialogDescription>
            </div>

            <div className="space-y-2.5 rounded-card border border-app-line bg-app-bg-subtle p-4 text-[14px]">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-app-ink-muted">Sản phẩm</p>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-app-ink-muted">Khung</span>
                <span className="text-right font-semibold text-app-ink">{selectedFrame?.label ?? "—"}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-app-ink-muted">Set ảnh</span>
                <span className="max-w-[200px] truncate text-right font-semibold text-app-ink">
                  {selectedThemes.length > 0 ? selectedThemes.map((t) => t.label).join(", ") : "—"}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-app-ink-muted">Sticker</span>
                <span className="text-right font-semibold text-app-ink">
                  {selectedSticker ? `${selectedSticker.label} ×${draft.stickerSelection?.qty ?? 1}` : "Không"}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 rounded-card border border-app-line bg-app-bg-subtle p-4 text-[14px]">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-app-ink-muted">Thanh toán</p>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-app-ink-muted">Tạm tính</span>
                <span className="font-semibold tabular-nums text-app-ink">{formatVnd(subtotal)}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-app-ink-muted">Phí giao hàng</span>
                <span className="font-semibold tabular-nums text-app-ink">
                  {shippingCost === 0 ? "Báo sau" : formatVnd(shippingCost)}
                </span>
              </div>
              {orderDiscount && orderDiscount.discountAmount > 0 ? (
                <div className="flex items-baseline justify-between gap-3 rounded-control bg-app-accent-soft px-2.5 py-1.5 font-medium text-app-accent">
                  <span>
                    {orderDiscount.discountCode
                      ? `Mã ${orderDiscount.discountCode}`
                      : (orderDiscount.discountName ?? "Giảm giá")}
                  </span>
                  <span className="tabular-nums">-{formatVnd(orderDiscount.discountAmount)}</span>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3 border-t border-app-line pt-2.5">
                <span className="font-bold text-app-ink">Tổng thanh toán</span>
                <span className="font-serif text-[18px] font-bold tabular-nums text-app-ink">
                  {formatVnd(orderTotal)}
                </span>
              </div>
            </div>

            {shipping.shippingAddress ? (
              <div className="flex items-start gap-2.5 rounded-control border border-app-line bg-app-bg-subtle px-3.5 py-3 text-[13px] text-app-ink-muted">
                <MapPin className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
                <span>
                  Giao đến: <strong className="font-semibold text-app-ink">{shipping.shippingAddress}</strong>
                </span>
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowConfirmDialog(false)}
                className="min-h-11 px-5"
              >
                Xem lại
              </Button>
              <Button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={submitting || submittedSuccess}
                className="min-h-11 bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-60"
              >
                <CalendarCheck className="size-4" aria-hidden="true" />
                Xác nhận đặt đơn
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="h-20 animate-pulse rounded-card bg-app-line/50" />
      <div className="h-20 animate-pulse rounded-card bg-app-line/50" />
      <div className="h-20 animate-pulse rounded-card bg-app-line/50" />
    </div>
  );
}

export default OrderPage;
