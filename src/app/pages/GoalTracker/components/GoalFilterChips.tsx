import { cn } from "@/app/components/ui/utils";

interface GoalFilterChipsProps {
  activeFilter: string;
  setActiveFilter: (filter: "all" | "12week" | "simple" | "dueSoon" | "atRisk" | "completed") => void;
  counts: {
    all: number;
    twelveWeek: number;
    simple: number;
    dueSoon: number;
    atRisk: number;
    completed: number;
  };
}

export function GoalFilterChips({ activeFilter, setActiveFilter, counts }: GoalFilterChipsProps) {
  const baseChips = [
    { id: "all" as const, label: "Tất cả", count: counts.all },
    { id: "12week" as const, label: "12 tuần", count: counts.twelveWeek },
    { id: "simple" as const, label: "Mục tiêu thường", count: counts.simple },
    { id: "completed" as const, label: "Hoàn thành", count: counts.completed },
  ];

  const extraChips = [
    ...(counts.dueSoon > 0 ? [{ id: "dueSoon" as const, label: "Sắp đến hạn", count: counts.dueSoon }] : []),
    ...(counts.atRisk > 0 ? [{ id: "atRisk" as const, label: "Cần chỉnh nhịp", count: counts.atRisk }] : []),
  ];

  const chips = [...baseChips, ...extraChips];

  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => {
        const isActive = activeFilter === chip.id;
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => setActiveFilter(chip.id)}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-4 py-1.5 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
              isActive
                ? "border-app-ink bg-app-ink text-app-surface"
                : "border-app-line bg-app-surface text-app-ink hover:border-app-accent/40",
            )}
          >
            <span>{chip.label}</span>
            <span className={cn("tabular-nums", isActive ? "opacity-90" : "text-app-ink-muted")}>{chip.count}</span>
          </button>
        );
      })}
    </div>
  );
}
