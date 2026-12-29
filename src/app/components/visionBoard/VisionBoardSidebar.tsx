import { CheckCircle2, Circle } from "lucide-react";
import { type JSX, useMemo } from "react";

import { LIFE_AREA_LABELS, LIFE_AREAS } from "@/app/utils/storage-constants";
import type { VisionBoardItem } from "@/app/utils/storage-types";

export interface VisionBoardSidebarProps {
  items: VisionBoardItem[];
  focusAreaIds?: string[];
  onSelectArea?: (areaName: string) => void;
  className?: string;
}

export function VisionBoardSidebar({
  items,
  focusAreaIds,
  onSelectArea,
  className,
}: VisionBoardSidebarProps): JSX.Element {
  const stats = useMemo(() => {
    const byArea: Record<string, number> = {};

    items.forEach((item) => {
      if (item.lifeAreaId) {
        byArea[item.lifeAreaId] = (byArea[item.lifeAreaId] ?? 0) + 1;
      }
    });

    const coveredCount = LIFE_AREAS.filter((area) => (byArea[area.name] ?? 0) > 0).length;

    return { byArea, coveredCount, total: items.length };
  }, [items]);

  const sortedAreas = useMemo(() => {
    const focusOrder = new Map((focusAreaIds ?? []).map((areaId, index) => [areaId, index]));

    return [...LIFE_AREAS].sort((a, b) => {
      const aFocusIndex = focusOrder.get(a.name);
      const bFocusIndex = focusOrder.get(b.name);
      const aIsFocus = aFocusIndex !== undefined;
      const bIsFocus = bFocusIndex !== undefined;

      if (aIsFocus !== bIsFocus) return aIsFocus ? -1 : 1;
      if (aIsFocus && bIsFocus) return aFocusIndex - bFocusIndex;
      return 0;
    });
  }, [focusAreaIds]);

  return (
    <div className={`flex flex-col gap-3 ${className ?? ""}`}>
      <div>
        <h2 className="font-serif text-[18px] font-bold tracking-tight text-app-ink">Các mảng</h2>
        <p className="mt-0.5 text-[13px] text-app-ink-muted">
          {stats.coveredCount} trên {LIFE_AREAS.length} đã có hình
        </p>
      </div>

      <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
        {sortedAreas.map((area) => {
          const count = stats.byArea[area.name] ?? 0;
          const isCovered = count > 0;
          const isFocus = focusAreaIds?.includes(area.name) ?? false;
          const label = LIFE_AREA_LABELS[area.name] ?? area.name;

          return (
            <button
              key={area.name}
              type="button"
              onClick={() => onSelectArea?.(area.name)}
              className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40"
              data-testid={`life-area-row-${area.name}`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {isCovered ? (
                  <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-app-accent" aria-hidden="true" />
                ) : (
                  <Circle className="h-[18px] w-[18px] shrink-0 text-app-ink-muted" aria-hidden="true" />
                )}
                <span className="truncate text-[14px] font-medium text-app-ink">{label}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {isFocus ? (
                  <span className="rounded-full bg-app-accent-soft px-2 py-0.5 text-[11px] font-semibold text-app-accent">
                    Trọng tâm
                  </span>
                ) : null}
                {count > 0 ? <span className="text-[12px] font-medium text-app-ink-muted">{count}</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-[12px] text-app-ink-muted">{stats.total} phần tử đang có trên bảng</p>
    </div>
  );
}
