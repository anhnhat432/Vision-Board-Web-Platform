import { Button } from "@/app/components/ui/button";
import { INCLUDED_DOCS } from "@/features/order/catalog/included";
import type { CatalogItem } from "@/features/order/catalog/types";
import { formatVnd } from "@/features/order/lib/pricing";
import type { LocalOrderDiscount, OrderLine } from "@/features/order/storage/order";

import { CatalogThumbnail } from "./CatalogThumbnail";

export interface OrderSummaryProps {
  lines: OrderLine[];
  subtotalVnd: number;
  shippingVnd: number;
  totalVnd: number;
  discount?: LocalOrderDiscount;
  isSubmittable: boolean;
  isSubmitting?: boolean;
  missingFields?: string[];
  onSubmit: () => void;
  selectedFrame: CatalogItem | null;
  selectedThemes: CatalogItem[];
  selectedSticker: CatalogItem | null;
  hideSubmitButton?: boolean;
  submitError?: string | null;
  canRetry?: boolean;
  onRetry?: () => void;
}

export function OrderSummary({
  lines,
  subtotalVnd,
  shippingVnd,
  totalVnd,
  discount,
  isSubmittable,
  isSubmitting,
  missingFields = [],
  onSubmit,
  selectedFrame,
  selectedThemes,
  selectedSticker,
  hideSubmitButton = false,
  submitError = null,
  canRetry = false,
  onRetry,
}: OrderSummaryProps) {
  const hasSelectedPreview = Boolean(selectedFrame || selectedThemes.length > 0 || selectedSticker);
  const hasDiscount = Boolean(discount && discount.discountAmount > 0);
  const discountLabel = discount?.discountCode
    ? `Mã ${discount.discountCode}`
    : (discount?.discountName ?? (discount?.source === "sale_event" ? "Ưu đãi đang áp dụng" : "Giảm giá"));

  return (
    <aside className="rounded-card border border-app-line bg-app-surface p-5 sm:p-6 space-y-4">
      <h2 className="font-serif text-[22px] font-bold text-app-ink">Đơn của bạn</h2>

      <div>
        {!hasSelectedPreview ? (
          <div className="relative flex aspect-[16/10] w-full flex-col justify-end overflow-hidden rounded-[12px] border border-app-line bg-app-bg-subtle">
            <picture className="block h-full w-full">
              <source srcSet="/printed_vision_kit.webp" type="image/webp" />
              <img
                src="/printed_vision_kit.png"
                alt="Bộ Vision board kit vật lý"
                className="absolute inset-0 h-full w-full object-cover"
                loading="eager"
                decoding="async"
              />
            </picture>
            <div className="relative bg-app-surface/90 px-3.5 py-2.5 text-left backdrop-blur-sm">
              <p className="text-[12px] text-app-ink-muted">Chọn khung và set ảnh để xem trước</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {selectedFrame ? (
              <div className="flex items-center gap-3">
                <CatalogThumbnail
                  item={selectedFrame}
                  className="h-14 w-14 shrink-0 rounded-[10px]"
                  showLabel
                  loading="eager"
                />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-app-ink">{selectedFrame.label}</div>
                  <div className="text-[13px] tabular-nums text-app-ink-muted">
                    {formatVnd(selectedFrame.priceVnd)}
                  </div>
                </div>
              </div>
            ) : null}
            {selectedThemes.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {selectedThemes.slice(0, 6).map((theme) => (
                  <CatalogThumbnail
                    key={theme.itemId}
                    item={theme}
                    className="aspect-square w-full rounded-[8px]"
                    compact
                    showLabel
                    loading="eager"
                  />
                ))}
              </div>
            ) : null}
            {selectedSticker ? (
              <div className="flex items-center gap-3">
                <CatalogThumbnail
                  item={selectedSticker}
                  className="h-12 w-12 shrink-0 rounded-[10px]"
                  compact
                  showLabel
                  loading="eager"
                />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-app-ink">{selectedSticker.label}</div>
                  <div className="text-[13px] tabular-nums text-app-ink-muted">
                    {formatVnd(selectedSticker.priceVnd)}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="divide-y divide-app-line text-[14px]">
        <div className="space-y-2.5 pb-3">
          {lines.length === 0 ? <p className="text-app-ink-muted">Chưa chọn sản phẩm.</p> : null}
          {lines.map((line) => (
            <div key={`${line.itemId}-${line.qty}`} className="flex items-start justify-between gap-3">
              <div className="min-w-0 text-app-ink">
                <span>{line.label}</span>
                {line.qty > 1 ? <span className="ml-1 text-[12px] text-app-ink-muted">× {line.qty}</span> : null}
              </div>
              <span className="shrink-0 font-medium tabular-nums text-app-ink">{formatVnd(line.lineTotalVnd)}</span>
            </div>
          ))}
          {INCLUDED_DOCS.map((doc) => (
            <div key={doc.id} className="flex items-start justify-between gap-3 text-app-ink-muted">
              <span>{doc.label}</span>
              <span className="shrink-0 font-medium text-app-ink-muted">Tặng</span>
            </div>
          ))}
        </div>

        <div className="space-y-2 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-app-ink-muted">Tạm tính</span>
            <span className="font-medium tabular-nums text-app-ink">{formatVnd(subtotalVnd)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-app-ink-muted">Phí giao hàng</span>
            <span className="font-medium tabular-nums text-app-ink">
              {shippingVnd === 0 ? "Báo sau" : formatVnd(shippingVnd)}
            </span>
          </div>
          {hasDiscount && discount ? (
            <div className="flex items-center justify-between gap-3 font-medium text-app-accent">
              <span>{discountLabel}</span>
              <span className="tabular-nums">-{formatVnd(discount.discountAmount)}</span>
            </div>
          ) : null}
        </div>

        <div className="flex items-baseline justify-between gap-3 pt-3">
          <span className="text-[15px] font-bold text-app-ink">Tổng tạm tính</span>
          <span className="font-serif text-[22px] font-bold tabular-nums text-app-ink">{formatVnd(totalVnd)}</span>
        </div>
      </div>

      {!isSubmittable && missingFields.length > 0 ? (
        <div className="rounded-control border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] px-3.5 py-2.5 text-[13px] text-app-ink">
          Còn thiếu: {missingFields.join(", ")}.
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="space-y-2.5 rounded-control border border-app-status-error/40 bg-[var(--app-status-error-soft)] px-3.5 py-3 text-[13px] text-app-ink"
        >
          <p className="font-medium text-app-status-error">{submitError}</p>
          {canRetry && onRetry ? (
            <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isSubmitting}>
              Thử lại
            </Button>
          ) : null}
        </div>
      ) : null}

      {!hideSubmitButton ? (
        <Button
          type="button"
          size="lg"
          className="min-h-12 w-full bg-app-accent text-[15px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover disabled:opacity-60"
          disabled={isSubmitting}
          onClick={onSubmit}
        >
          {isSubmitting
            ? "Đang gửi..."
            : isSubmittable
              ? `Đặt đơn — ${formatVnd(totalVnd)}`
              : "Kiểm tra lại để đặt đơn"}
        </Button>
      ) : null}

      <p className="text-[12px] leading-relaxed text-app-ink-muted">
        {hasDiscount
          ? "Tổng tạm tính đã gồm ưu đãi. Shop sẽ xác nhận phí giao hàng qua email hoặc điện thoại trước khi gửi kit."
          : "Tổng đơn cuối cùng = tạm tính + phí giao hàng. Shop sẽ xác nhận phí giao hàng qua email hoặc điện thoại trước khi gửi kit."}
      </p>
    </aside>
  );
}
