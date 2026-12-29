import { cn } from "@/app/components/ui/utils";
import type { CatalogItem } from "@/features/order/catalog/types";
import { formatVnd } from "@/features/order/lib/pricing";

import { CatalogThumbnail } from "./CatalogThumbnail";

export interface FrameSizePickerProps {
  frames: CatalogItem[];
  selected: string | null;
  onChange: (itemId: string) => void;
}

function frameDimensions(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("lớn") || lower.includes("large")) return "60×40 cm";
  if (lower.includes("nhỏ") || lower.includes("small")) return "30×20 cm";
  if (/^\d+\s*[×x]\s*\d+/.test(label.trim())) return `${label.trim()} cm`;
  return "45×30 cm";
}

export function FrameSizePicker({ frames, selected, onChange }: FrameSizePickerProps) {
  return (
    <div className="flex flex-col gap-2.5">
      {frames.map((frame) => {
        const isSelected = selected === frame.itemId;
        return (
          <button
            type="button"
            key={frame.itemId}
            onClick={() => onChange(frame.itemId)}
            aria-pressed={isSelected}
            className={cn(
              "flex w-full items-center gap-3.5 rounded-card border bg-app-surface px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35",
              isSelected
                ? "border-2 border-app-accent bg-app-surface"
                : "border-app-line hover:border-app-accent/45",
            )}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                isSelected ? "border-app-accent" : "border-app-line-strong",
              )}
              aria-hidden="true"
            >
              {isSelected ? <span className="size-2.5 rounded-full bg-app-accent" /> : null}
            </span>

            {frame.thumbnail ? (
              <CatalogThumbnail
                item={frame}
                className="size-12 shrink-0 rounded-[10px]"
                compact
                loading="eager"
              />
            ) : (
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-app-line bg-app-bg-subtle px-1 text-center">
                <span className="font-mono text-[10px] font-semibold leading-tight text-app-ink-muted">
                  {frameDimensions(frame.label)}
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold text-app-ink">{frame.label}</div>
              {frame.description ? (
                <div className="mt-0.5 text-[13px] text-app-ink-muted">{frame.description}</div>
              ) : null}
            </div>

            <div className="shrink-0 text-[15px] font-bold tabular-nums text-app-ink">
              {formatVnd(frame.priceVnd)}
            </div>
          </button>
        );
      })}
    </div>
  );
}
