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

const CHART_WIDTH = 622;
const CHART_HEIGHT = 240;
const LEFT = 40;
const RIGHT = 18;
const TOP = 24;
const BOTTOM = 32;

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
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

  const xOf = (weekIdx: number) => LEFT + (weekIdx * (CHART_WIDTH - LEFT - RIGHT)) / 11;
  const yOf = (val: number) => TOP + ((100 - val) * (CHART_HEIGHT - TOP - BOTTOM)) / 100;

  const polylineStr = plottedPoints
    .map((pt, idx) => `${xOf(idx).toFixed(1)},${yOf(pt.percent).toFixed(1)}`)
    .join(" ");

  return (
    <section
      className="flex flex-col gap-4 rounded-[16px] border border-app-line bg-app-surface p-[18px] lg:p-6"
      aria-labelledby="dashboard-trend-title"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            id="dashboard-trend-title"
            className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]"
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
        <svg
          role="img"
          aria-label="Biểu đồ tiến độ 12 tuần"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="block h-auto w-full"
        >
          <title>Tiến độ thực thi theo từng tuần</title>

          {/* Horizontal reference lines: 0%, 50%, 100% */}
          {[0, 50, 100].map((v) => {
            const y = yOf(v);
            return (
              <g key={v}>
                <line x1={LEFT} x2={CHART_WIDTH - RIGHT} y1={y} y2={y} stroke="var(--app-line)" strokeWidth="1" />
                <text
                  x={LEFT - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12"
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
                key={idx}
                x1={x}
                x2={x}
                y1={TOP}
                y2={CHART_HEIGHT - BOTTOM}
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
            return (
              <g key={pt.week}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isLast ? 7 : 5}
                  fill={isLast ? "#C6EE4F" : "var(--app-accent)"}
                  stroke="var(--app-accent)"
                  strokeWidth="2"
                >
                  <title>{`Tuần ${pt.week}: ${pt.percent}% (${pt.completedTasks}/${pt.totalTasks} việc)`}</title>
                </circle>
                <text
                  x={cx + (idx === 0 ? 4 : 12)}
                  y={cy + (idx === 0 ? -13 : isLast ? 0 : -6)}
                  textAnchor="start"
                  fontSize="13"
                  fontWeight="600"
                  fill="var(--app-ink)"
                  fontFamily="var(--app-font-sans)"
                >
                  {pt.percent}%
                </text>
              </g>
            );
          })}

          {/* Week numbers 1..12 */}
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((weekNum) => {
            const isCurrent = weekNum === maxWeekToPlot;
            return (
              <text
                key={`week-label-${weekNum}`}
                x={xOf(weekNum - 1)}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
                fontSize="13"
                fontWeight={isCurrent ? "700" : "400"}
                fill={isCurrent ? "var(--app-ink)" : "var(--app-ink-muted)"}
                fontFamily="var(--app-font-sans)"
              >
                {weekNum}
              </text>
            );
          })}
        </svg>
      </div>

      <p className="text-[14px] text-app-ink-muted">Đường chấm ở tuần 4, 8 và 12 là mốc kiểm tra.</p>
    </section>
  );
}
