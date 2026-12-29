export interface CycleRailWeek {
  weekNumber: number;
  state: "reviewed" | "current" | "upcoming";
  score: number | null;
  checkpoint: boolean;
}

export function buildCycleRailWeeks(input: {
  totalWeeks: number;
  currentWeek: number;
  reviewedWeeks: number[];
  scoreByWeek: Record<number, number>;
  checkpoints: number[];
}): CycleRailWeek[] {
  const totalWeeks = Math.max(0, Math.floor(input.totalWeeks));
  const reviewed = new Set(input.reviewedWeeks);
  const checkpoints = new Set(input.checkpoints);

  return Array.from({ length: totalWeeks }, (_, index) => {
    const weekNumber = index + 1;
    return {
      weekNumber,
      state: weekNumber === input.currentWeek ? "current" : reviewed.has(weekNumber) ? "reviewed" : "upcoming",
      score: input.scoreByWeek[weekNumber] ?? null,
      checkpoint: checkpoints.has(weekNumber),
    };
  });
}

function getWeekLabel(week: CycleRailWeek): string {
  const stateLabel =
    week.state === "reviewed" ? "đã chốt đánh giá" : week.state === "current" ? "tuần hiện tại" : "sắp tới";
  const checkpointLabel = week.checkpoint ? ", mốc kiểm tra" : "";
  const scoreLabel = week.score === null ? "" : `, ${week.score}%`;
  return `Tuần ${week.weekNumber}, ${stateLabel}${checkpointLabel}${scoreLabel}`;
}

function getWeekClassName(week: CycleRailWeek, selected: boolean): string {
  const stateClassName =
    week.state === "current"
      ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
      : week.state === "reviewed"
        ? "border-app-accent/35 bg-app-accent-soft text-app-accent"
        : "border-app-line-strong bg-app-surface text-app-ink-soft";
  const selectedClassName = selected
    ? "ring-2 ring-app-highlight/80 ring-offset-2 ring-offset-app-bg"
    : "hover:border-app-accent/45 hover:bg-app-accent-subtle";
  return `${stateClassName} ${selectedClassName}`;
}

export function TwelveWeekCycleRail({
  weeks,
  selectedWeek,
  onSelectWeek,
  label,
  compact = false,
  variant = "default",
}: {
  weeks: CycleRailWeek[];
  selectedWeek?: number;
  onSelectWeek?: (weekNumber: number) => void;
  label: string;
  compact?: boolean;
  variant?: "default" | "band";
}) {
  if (variant === "band") {
    return (
      <section aria-label={label} data-testid="twelve-week-cycle-rail" className="min-w-0">
        <ol className="flex gap-1 p-0 sm:gap-2">
          {weeks.map((week) => {
            const isCurrent = week.state === "current";
            const selected = selectedWeek === week.weekNumber;
            const labelText = getWeekLabel(week);
            const rawPercent = week.score ?? 0;
            const fillPercent =
              week.state === "upcoming" && week.score === null
                ? 0
                : Math.min(100, Math.max(rawPercent, isCurrent ? 8 : rawPercent > 0 ? 10 : 0));

            const bar = (
              <>
                <span
                  aria-hidden="true"
                  className={`flex w-full items-end overflow-hidden rounded-[6px] bg-white/10 transition-shadow sm:rounded-[7px] ${
                    compact ? "h-10" : "h-[52px] sm:h-[72px]"
                  } ${
                    isCurrent
                      ? "ring-2 ring-[var(--app-highlight)]"
                      : selected
                        ? "ring-2 ring-white/80"
                        : "group-hover:ring-1 group-hover:ring-white/40"
                  }`}
                >
                  <span
                    className={`block w-full transition-[height] duration-300 ${
                      isCurrent ? "bg-[var(--app-highlight)]" : "bg-[#6FB48C]"
                    }`}
                    style={{ height: `${fillPercent}%` }}
                  />
                </span>
                <span
                  className={`text-[12px] font-semibold tabular-nums sm:text-[14px] ${
                    week.checkpoint ? "underline underline-offset-4" : ""
                  } ${
                    isCurrent
                      ? "text-[var(--app-highlight)]"
                      : selected
                        ? "text-white"
                        : "text-[#A9C6B4]"
                  }`}
                >
                  {week.weekNumber}
                </span>
              </>
            );

            return (
              <li key={week.weekNumber} className="min-w-0 flex-1 list-none">
                {onSelectWeek ? (
                  <button
                    type="button"
                    aria-label={labelText}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-pressed={selected}
                    data-selected={selected || undefined}
                    onClick={() => onSelectWeek(week.weekNumber)}
                    className="group flex w-full min-w-0 cursor-pointer flex-col items-stretch gap-1.5 rounded-[7px] text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-highlight)]"
                  >
                    {bar}
                  </button>
                ) : (
                  <output
                    aria-label={labelText}
                    aria-current={isCurrent ? "step" : undefined}
                    className="flex w-full min-w-0 flex-col items-stretch gap-1.5 text-center"
                  >
                    {bar}
                  </output>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    );
  }

  return (
    <section
      aria-label={label}
      data-testid="twelve-week-cycle-rail"
      className="min-w-0 overflow-x-auto overscroll-x-contain pb-2"
    >
      <ol className={`grid grid-cols-12 gap-2 p-0 ${compact ? "min-w-[560px]" : "min-w-[680px]"}`}>
        {weeks.map((week) => {
          const selected = selectedWeek === week.weekNumber;
          const labelText = getWeekLabel(week);
          const className = getWeekClassName(week, selected);
          const content = (
            <>
              <span className="font-mono text-sm font-bold leading-none tabular-nums">{week.weekNumber}</span>
              {!compact && week.score !== null ? (
                <span className="mt-1 text-[11px] font-semibold tabular-nums">{week.score}%</span>
              ) : null}
              {week.checkpoint ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 right-1 h-1.5 w-1.5 rotate-45 bg-app-highlight shadow-[0_0_0_1px_var(--app-accent)]"
                />
              ) : null}
            </>
          );

          return (
            <li key={week.weekNumber} className="min-w-0 list-none">
              {onSelectWeek ? (
                <button
                  type="button"
                  aria-label={labelText}
                  aria-current={week.state === "current" ? "step" : undefined}
                  aria-pressed={selected}
                  data-selected={selected || undefined}
                  onClick={() => onSelectWeek(week.weekNumber)}
                  className={`relative flex min-h-11 w-full flex-col items-center justify-center rounded-control border px-2 transition-[background-color,color,border-color,box-shadow,transform] duration-200 active:scale-[0.98] ${className}`}
                >
                  {content}
                </button>
              ) : (
                <output
                  aria-label={labelText}
                  aria-current={week.state === "current" ? "step" : undefined}
                  className={`relative flex min-h-11 flex-col items-center justify-center rounded-control border px-2 ${className}`}
                >
                  {content}
                </output>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
