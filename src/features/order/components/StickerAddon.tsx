import { Button } from "@/app/components/ui/button";
import type { CatalogItem } from "@/features/order/catalog/types";
import { formatVnd } from "@/features/order/lib/pricing";

import { CatalogThumbnail } from "./CatalogThumbnail";

export interface StickerAddonProps {
  sticker: CatalogItem | null;
  value: { itemId: string; qty: number } | null;
  onChange: (next: { itemId: string; qty: number } | null) => void;
}

export function StickerAddon({ sticker, value, onChange }: StickerAddonProps) {
  if (!sticker) return null;
  const expanded = Boolean(value);
  const maxQty = sticker.maxQty ?? 10;

  function setQty(raw: number) {
    if (!sticker) return;
    const safe = Number.isFinite(raw) ? raw : 1;
    const clamped = Math.max(1, Math.min(maxQty, Math.floor(safe)));
    onChange({ itemId: sticker.itemId, qty: clamped });
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-card border border-app-line bg-app-surface p-4">
      {sticker.thumbnail ? (
        <CatalogThumbnail
          item={sticker}
          className="h-16 w-16 shrink-0 rounded-[12px]"
          compact
          loading="eager"
        />
      ) : (
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[12px] border border-app-line bg-app-bg-subtle text-[24px]"
          aria-hidden="true"
        >
          🌸
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-1">
        <div className="text-[15px] font-semibold text-app-ink">{sticker.label}</div>
        <div className="text-[13px] text-app-ink-muted">
          {formatVnd(sticker.priceVnd)} mỗi tờ, không bắt buộc
        </div>
        {expanded && value ? (
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <label className="text-[13px] font-medium text-app-ink-muted" htmlFor="sticker-qty">
              Số lượng
            </label>
            <input
              id="sticker-qty"
              type="number"
              min={1}
              max={maxQty}
              value={value.qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="h-9 w-20 rounded-control border border-app-line bg-app-surface px-2.5 text-[14px] text-app-ink outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/25"
            />
            <span className="text-[12px] text-app-ink-muted">Tối đa {maxQty}</span>
          </div>
        ) : null}
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          if (expanded) {
            onChange(null);
          } else {
            onChange({ itemId: sticker.itemId, qty: 1 });
          }
        }}
        className={
          expanded
            ? "min-h-10 shrink-0 px-4 text-app-ink-muted hover:text-app-ink"
            : "min-h-10 shrink-0 border-app-line bg-app-surface px-4 font-semibold text-app-ink hover:border-app-accent hover:text-app-accent"
        }
      >
        {expanded ? "Bỏ" : "Thêm sticker"}
      </Button>
    </div>
  );
}
