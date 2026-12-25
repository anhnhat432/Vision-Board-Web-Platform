import { useMemo } from "react";
import { Link } from "react-router";
import type { WeeklyProgressPoint } from "@/features/dashboard/helpers/dashboardInsights";

interface TwelveWeekTrendCardProps {
  points: WeeklyProgressPoint[];
  currentWeek: number | null;
}

interface TrendPoint {
  week: number;
  percent: number;
  completedTasks: number;
  totalTasks: number;
}

interface ChartConfig {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  axisFontSize: number;
  valueFontSize: number;
  dotRadius: number;
  lastDotRadius: number;
  weekTicks: number[];
}

const DESKTOP_WEEKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getMobileWeekTicks(currentWeek: number): number[] {
  const unique = new Set<number>([1, 4, 8, 12, Math.min(12, Math.max(1, currentWeek))]);
  return Array.from(unique).sort((a, b) => a - b);
}

/**
 * Computes non-overlapping label positions for trend points, especially when
 * values are near 0% (avoiding overlapping the baseline/polyline or neighbor labels).
 */
function computeLabelLayout(
  plottedPoints: TrendPoint[],
  xOf: (idx: number) => number,
  yOf: (val: number) => number,
  config: ChartConfig,
): Array<{ x: number; y: number; anchor: "start" | "middle" | "end" }> {
  const minY = config.top + config.valueFontSize;
  const maxY = config.height - config.bottom - 8;

  return plottedPoints.map((pt, idx) => {
    const cx = xOf(idx);
    const cy = yOf(pt.percent);
    const isFirst = idx === 0;
    const isLast = idx === plottedPoints.length - 1;
    const prev = idx > 0 ? plottedPoints[idx - 1] : null;
    const closeToPrev =
      prev !== null && Math.abs(pt.percent - prev.percent) <= 14 && cx - xOf(idx - 1) < 56;

    // Near 0% — always float label clearly above the baseline & dot; stagger odd indices if clustered.
    if (pt.percent <= 20) {
      const lift = closeToPrev && idx % 2 === 1 ? 26 : 14;
      return {
        x: isFirst ? cx + 2 : isLast && cx < config.width - config.right - 36 ? cx + 10 : cx,
        y: Math.max(minY, cy - lift),
        anchor: isFirst || (isLast && cx < config.width - config.right - 36) ? "start" : "middle",
      };
    }

    // Near 100% — place label below dot so it never clips the top edge.
    if (pt.percent >= 86) {
      return {
        x: isFirst ? cx + 4 : cx,
        y: Math.min(maxY, cy + 19),
        anchor: isFirst ? "start" : "middle",
      };
    }

    // Middle range
    if (isLast && cx < config.width - config.right - 40) {
      return {
        x: cx + 11,
        y: Math.min(maxY, Math.max(minY, cy + 4)),
        anchor: "start",
      };
    }

    const lift = closeToPrev && idx % 2 === 1 ? 22 : 12;
    return {
      x: isFirst ? cx + 2 : cx,
      y: Math.max(minY, cy - lift),
      anchor: isFirst ? "start" : "middle",
    };
  });
}

function TrendChartSvg({
  plottedPoints,
  maxWeekToPlot,
  config,
  className,
}: {
  plottedPoints: TrendPoint[];
  maxWeekToPlot: number;
  config: ChartConfig;
  className: string;
}) {
  const xOf = (weekIdx: number) =>
    config.left + (weekIdx * (config.width - config.left - config.right)) / 11;
  const yOf = (val: number) =>
    config.top + ((100 - val) * (config.height - config.top - config.bottom)) / 100;

  const polylineStr = plottedPoints
    .map((pt, idx) => `${xOf(idx).toFixed(1)},${yOf(pt.percent).toFixed(1)}`)
    .join(" ");

  const labelLayouts = computeLabelLayout(plottedPoints, xOf, yOf, config);

  return (
    <svg
      role="img"
      aria-label="Biểu đồ tiến độ 12 tuần"
      viewBox={`0 0 ${config.width} ${config.height}`}
      className={className}
    >
      <title>Tiến độ thực thi theo từng tuần</title>

      {/* Horizontal reference lines: 0%, 50%, 100% */}
      {[0, 50, 100].map((v) => {
        const y = yOf(v);
        return (
          <g key={`grid-${v}`}>
            <line
              x1={config.left}
              x2={config.width - config.right}
              y1={y}
              y2={y}
              stroke="var(--app-line)"
              strokeWidth="1"
            />
            <text
              x={config.left - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={config.axisFontSize}
              fill="var(--app-ink-muted)"
              fontFamily="var(--app-font-sans)"
            >
              {v}%
            </text>
          </g>
        );
      })}

      {/* Milestone vertical dashed lines at weeks 4, 8, 12 */}
      {[3, 7, 11].map((idx) => {
        const x = xOf(idx);
        return (
          <line
            key={`milestone-${idx + 1}`}
            x1={x}
            x2={x}
            y1={config.top}
            y2={config.height - config.bottom}
            stroke="var(--app-ink-muted)"
            strokeDasharray="3 5"
            opacity="0.55"
          />
        );
      })}

      {/* Trend polyline */}
      {plottedPoints.length > 1 ? (
        <polyline
          points={polylineStr}
          fill="none"
          stroke="var(--app-accent)"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ) : null}

      {/* Data dots + % labels */}
      {plottedPoints.map((pt, idx) => {
        const cx = xOf(idx);
        const cy = yOf(pt.percent);
        const isLast = idx === plottedPoints.length - 1;
        const pos = labelLayouts[idx];
        return (
          <g key={`pt-${pt.week}`}>
            <circle
              cx={cx}
              cy={cy}
              r={isLast ? config.lastDotRadius : config.dotRadius}
              fill={isLast ? "var(--app-highlight)" : "var(--app-accent)"}
              stroke="var(--app-accent)"
              strokeWidth="2"
            >
              <title>{`Tuần ${pt.week}: ${pt.percent}% (${pt.completedTasks}/${pt.totalTasks} việc)`}</title>
            </circle>
            <text
              x={pos.x}
              y={pos.y}
              textAnchor={pos.anchor}
              fontSize={config.valueFontSize}
              fontWeight="600"
              fill="var(--app-ink)"
              fontFamily="var(--app-font-sans)"
            >
              {pt.percent}%
            </text>
          </g>
        );
      })}

      {/* Week tick labels */}
      {config.weekTicks.map((weekNum) => {
        const isCurrent = weekNum === maxWeekToPlot;
        return (
          <text
            key={`week-tick-${weekNum}`}
            x={xOf(weekNum - 1)}
            y={config.height - 8}
            textAnchor="middle"
            fontSize={config.axisFontSize}
            fontWeight={isCurrent ? "700" : "400"}
            fill={isCurrent ? "var(--app-ink)" : "var(--app-ink-muted)"}
            fontFamily="var(--app-font-sans)"
          >
            {weekNum}
          </text>
        );
      })}
    </svg>
  );
}

export function TwelveWeekTrendCard({ points, currentWeek }: TwelveWeekTrendCardProps) {
  const maxWeekToPlot = Math.min(12, Math.max(1, currentWeek ?? points.length ?? 1));

  const plottedPoints: TrendPoint[] = useMemo(() => {
    const byWeek = new Map(points.map((p) => [p.weekNumber, p]));
    return Array.from({ length: maxWeekToPlot }, (_, idx) => {
      const week = idx + 1;
      const found = byWeek.get(week);
      return {
        week,
        percent: clampPercent(found?.executionScore ?? 0),
        completedTasks: found?.completedTasks ?? 0,
        totalTasks: found?.totalTasks ?? 0,
      };
    });
  }, [maxWeekToPlot, points]);

  const mobileConfig: ChartConfig = useMemo(
    () => ({
      width: 316,
      height: 196,
      left: 38,
      right: 16,
      top: 26,
      bottom: 30,
      axisFontSize: 12,
      valueFontSize: 12,
      dotRadius: 4.5,
      lastDotRadius: 6,
      weekTicks: getMobileWeekTicks(maxWeekToPlot),
    }),
    [maxWeekToPlot],
  );

  const desktopConfig: ChartConfig = {
    width: 622,
    height: 240,
    left: 42,
    right: 20,
    top: 28,
    bottom: 32,
    axisFontSize: 13,
    valueFontSize: 13,
    dotRadius: 5,
    lastDotRadius: 7,
    weekTicks: DESKTOP_WEEKS,
  };

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6"
      aria-labelledby="dashboard-trend-title"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            id="dashboard-trend-title"
            className="font-serif text-[20px] font-bold leading-snug tracking-[-0.01em] text-app-ink lg:text-[22px]"
          >
            Đường 12 tuần
          </h2>
          <p className="mt-0.5 text-[15px] text-app-ink-muted">Phần trăm việc hoàn thành theo từng tuần</p>
        </div>
        <Link
          to="/12-week-system?tab=progress"
          className="hidden shrink-0 text-[15px] font-semibold text-app-accent hover:underline sm:inline"
        >
          Xem tiến độ
        </Link>
      </div>

      <div className="w-full overflow-hidden">
        <TrendChartSvg
          plottedPoints={plottedPoints}
          maxWeekToPlot={maxWeekToPlot}
          config={mobileConfig}
          className="block h-auto w-full sm:hidden"
        />
        <TrendChartSvg
          plottedPoints={plottedPoints}
          maxWeekToPlot={maxWeekToPlot}
          config={desktopConfig}
          className="hidden h-auto w-full sm:block"
        />
      </div>

      <p className="text-[14px] text-app-ink-muted">Đường chấm ở tuần 4, 8 và 12 là mốc kiểm tra.</p>
    </section>
  );
}
