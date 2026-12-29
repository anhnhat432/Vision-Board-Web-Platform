import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/app/components/ui/utils";
import type { CatalogItem } from "@/features/order/catalog/types";
import { formatVnd } from "@/features/order/lib/pricing";

import { CatalogThumbnail } from "./CatalogThumbnail";

export interface ThemePickerProps {
  themes: CatalogItem[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export function ThemePicker({ themes, selected, onChange }: ThemePickerProps) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (!query.trim()) return themes;
    const q = query.toLowerCase();
    return themes.filter((t) => t.label.toLowerCase().includes(q));
  }, [themes, query]);

  function toggle(itemId: string) {
    if (selected.includes(itemId)) {
      onChange(selected.filter((id) => id !== itemId));
    } else {
      onChange([...selected, itemId]);
    }
  }

  const basePrice = themes[0]?.priceVnd;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-app-ink-muted">
        <p>
          {typeof basePrice === "number" ? `${formatVnd(basePrice)} mỗi set.` : null}{" "}
          {selected.length > 0 ? (
            <span className="font-semibold text-app-accent">Đã chọn {selected.length} set.</span>
          ) : (
            <span>Chọn ít nhất 1 set ảnh.</span>
          )}
        </p>
        <span className="text-[13px] text-app-ink-muted">{themes.length} set hiện có</span>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-app-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Tìm chủ đề"
          placeholder="Tìm chủ đề…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 w-full rounded-control border border-app-line bg-app-surface pl-10 pr-4 text-[14px] text-app-ink outline-none transition focus:border-app-accent focus:ring-2 focus:ring-app-accent/25 placeholder:text-app-ink-muted"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {filtered.map((theme, index) => {
          const isOn = selected.includes(theme.itemId);
          return (
            <button
              type="button"
              key={theme.itemId}
              onClick={() => toggle(theme.itemId)}
              aria-pressed={isOn}
              className="group relative flex flex-col gap-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35 rounded-card"
            >
              <div
                className={cn(
                  "relative aspect-square w-full overflow-hidden rounded-[12px] border transition-all",
                  isOn
                    ? "border-app-accent ring-2 ring-app-accent"
                    : "border-app-line group-hover:border-app-accent/50",
                )}
              >
                <CatalogThumbnail
                  item={theme}
                  className="h-full w-full rounded-none border-0"
                  compact
                  loading={index < 8 ? "eager" : "lazy"}
                />
                {isOn ? (
                  <span
                    className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-[6px] bg-app-accent text-[var(--app-ink-on-accent)] shadow-sm"
                    aria-hidden="true"
                  >
                    <Check className="size-3.5" strokeWidth={2.6} />
                  </span>
                ) : null}
              </div>
              <div className="min-w-0 px-0.5">
                <div className="truncate text-[14px] font-semibold text-app-ink">{theme.label}</div>
                <div className="text-[12px] tabular-nums text-app-ink-muted">{formatVnd(theme.priceVnd)}</div>
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-card border border-dashed border-app-line bg-app-surface px-4 py-6 text-center text-[14px] text-app-ink-muted">
          Không tìm thấy set ảnh phù hợp với &ldquo;{query}&rdquo;.
        </p>
      ) : null}
    </div>
  );
}
