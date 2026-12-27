import { MamArtwork, MamSpeechBubble } from "./MascotArtwork";

interface TwelveWeekPathProps {
  /** Pass null/undefined to show the 12-week bar neutrally without highlighting a specific week. */
  currentWeek?: number | null;
  totalWeeks?: number;
  message: string;
  className?: string;
}

/**
 * Signature 12-week bar with Mầm standing directly above the current week.
 * Matches `.path` / `.pr` / `.ps` in design-mockup/source/style.css.
 */
export function TwelveWeekPath({
  currentWeek,
  totalWeeks = 12,
  message,
  className = "",
}: TwelveWeekPathProps) {
  const safeTotal = Math.max(1, totalWeeks);
  const hasSpecificWeek = typeof currentWeek === "number" && Number.isFinite(currentWeek);
  const clampedWeek = hasSpecificWeek ? Math.min(Math.max(1, Math.round(currentWeek)), safeTotal) : 1;
  const leftFlex = Math.max(0.5, clampedWeek - 0.5);
  const rightFlex = Math.max(0.5, safeTotal + 0.5 - clampedWeek);
  const isNearEnd = hasSpecificWeek && clampedWeek >= safeTotal - 3;

  return (
    <section
      className={`flex flex-col ${className}`}
      aria-label={hasSpecificWeek ? `Thanh ${safeTotal} tuần, đang ở tuần ${clampedWeek}` : `Thanh ${safeTotal} tuần`}
    >
      {/* Desktop row */}
      <div className="hidden items-end sm:flex" style={{ height: 104 }}>
        <div style={{ flex: `${leftFlex} 1 0` }} className="min-w-0">
          {isNearEnd ? (
            <div className="flex justify-end pb-[22px] pr-[52px]">
              <MamSpeechBubble message={message} tone="light" className="max-w-[420px]" />
            </div>
          ) : null}
        </div>
        <div className="flex w-0 justify-center">
          <MamArtwork width={76} />
        </div>
        <div style={{ flex: `${rightFlex} 1 0` }} className="min-w-0">
          {!isNearEnd ? (
            <div className="flex items-end pb-[22px] pl-[52px]">
              <MamSpeechBubble message={message} tone="light" className="max-w-[470px]" />
            </div>
          ) : null}
        </div>
      </div>

      {/* Mobile row */}
      <div className="flex items-end sm:hidden" style={{ minHeight: 60 }}>
        <div style={{ flex: `${leftFlex} 1 0` }} className="min-w-0">
          {isNearEnd ? (
            <div className="flex justify-end pb-2 pr-7">
              <MamSpeechBubble message={message} tone="light" />
            </div>
          ) : null}
        </div>
        <div className="flex w-0 justify-center">
          <MamArtwork width={44} />
        </div>
        <div style={{ flex: `${rightFlex} 1 0` }} className="min-w-0">
          {!isNearEnd ? (
            <div className="flex items-end pb-2 pl-7">
              <MamSpeechBubble message={message} tone="light" />
            </div>
          ) : null}
        </div>
      </div>

      {/* 12 pill segments */}
      <div className="flex gap-1 sm:gap-1.5">
        {Array.from({ length: safeTotal }, (_, index) => {
          const week = index + 1;
          const isDone = hasSpecificWeek && week < clampedWeek;
          const isCurrent = hasSpecificWeek && week === clampedWeek;

          return (
            <div
              key={week}
              className={`flex flex-1 flex-col gap-2 text-center text-[13px] font-semibold sm:text-[14px] ${
                isCurrent ? "text-[var(--app-highlight)]" : "text-[#A9C6B4]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`block h-[14px] rounded-[5px] ${
                  isCurrent
                    ? "bg-[var(--app-highlight)]"
                    : isDone
                      ? "bg-[#6FB48C]"
                      : "bg-white/16"
                }`}
              />
              <span>{week}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface TwelveWeekRulerProps {
  currentWeek: number;
  weekPercents?: number[];
  totalWeeks?: number;
  variant?: "band" | "lite";
  compact?: boolean;
  className?: string;
}

/**
 * 12-week vertical completion ruler matching `.ruler` in design-mockup/source/style.css.
 */
export function TwelveWeekRuler({
  currentWeek,
  weekPercents = [],
  totalWeeks = 12,
  variant = "band",
  compact = false,
  className = "",
}: TwelveWeekRulerProps) {
  const safeTotal = Math.max(1, totalWeeks);
  const clampedWeek = Math.min(Math.max(1, Math.round(currentWeek)), safeTotal);
  const isLite = variant === "lite";

  return (
    <section
      className={`flex gap-1 sm:gap-2 ${className}`}
      aria-label={`Thanh tiến độ ${safeTotal} tuần`}
    >
      {Array.from({ length: safeTotal }, (_, index) => {
        const week = index + 1;
        const isCurrent = week === clampedWeek;
        const isMilestone = week === 4 || week === 8 || week === 12;
        const rawPct = weekPercents[index] ?? 0;
        const pct = week > clampedWeek ? 0 : isCurrent ? Math.max(rawPct, 8) : rawPct;

        return (
          <div key={week} className="flex min-w-0 flex-1 flex-col items-stretch gap-[7px] text-center">
            <div
              className={`flex items-end overflow-hidden rounded-[5px] sm:rounded-[7px] ${
                compact ? "h-8" : "h-[52px] sm:h-[72px]"
              } ${
                isLite
                  ? `bg-app-accent-soft ${isCurrent ? "ring-2 ring-app-accent" : ""}`
                  : `bg-white/10 ${isCurrent ? "ring-2 ring-[var(--app-highlight)]" : ""}`
              }`}
            >
              <span
                aria-hidden="true"
                className={`block w-full transition-[height] duration-300 ${
                  isLite
                    ? isCurrent
                      ? "bg-app-accent"
                      : "bg-app-accent/55"
                    : isCurrent
                      ? "bg-[var(--app-highlight)]"
                      : "bg-[#6FB48C]"
                }`}
                style={{ height: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
            <span
              className={`text-[13px] font-semibold sm:text-[14px] ${
                isMilestone ? "underline underline-offset-4" : ""
              } ${
                isLite
                  ? isCurrent
                    ? "text-app-accent"
                    : "text-app-ink-muted"
                  : isCurrent
                    ? "text-[var(--app-highlight)]"
                    : "text-[#A9C6B4]"
              }`}
            >
              {week}
            </span>
          </div>
        );
      })}
    </section>
  );
}
