import { AlertTriangle, CheckCircle2, ChevronDown } from "lucide-react";
import type { PendingSMARTGoal } from "@/lib/smart-goal";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../../../components/ui/collapsible";
import type { FeasibilityBottleneck, ResultData } from "../types";

function getPrePlanAction(bottleneck: FeasibilityBottleneck): string {
  switch (bottleneck.axis) {
    case "time":
      return "Khóa ít nhất 2 khung giờ cố định trong tuần cho mục tiêu này.";
    case "energy":
      return "Chọn thời điểm trong ngày bạn còn năng lượng nhất để làm việc chính.";
    case "resources":
      return "Xác định 1–2 nguồn lực hoặc kỹ năng cần bổ sung ngay tuần đầu.";
    case "clarity":
      return "Thu hẹp mục tiêu về một kết quả chính duy nhất có thể đo được trong 12 tuần.";
    case "obstacle":
      return "Viết ra trở ngại chính và cách xử lý khi gặp nó.";
    case "routine":
      return "Khóa lịch cố định cho mục tiêu trước khi thêm bất kỳ việc mới nào.";
    case "confidence":
      return "Chọn một bước nhỏ nhất bạn chắc chắn hoàn thành được trong tuần đầu.";
    case "wheel":
      return "Cân nhắc củng cố nền tảng mảng này song song với mục tiêu.";
    default:
      return "Tinh chỉnh kế hoạch hành động cho vừa sức.";
  }
}

interface ResultStepProps {
  result: ResultData;
  focusArea: string;
  pendingGoal: PendingSMARTGoal;
  onContinue: () => void;
  onAdjustGoal: () => void;
  answers?: Record<number, string>;
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/**
 * Clean feasibility result screen matching mockup 23 (`23-kha-thi-ket-qua.png`).
 * Preserves the collapsible 7-dimension diagnostic breakdown (collapsed by default).
 */
export function ResultStep({ result, pendingGoal }: ResultStepProps) {
  const scorePercent = clampPercent(Math.round((result.adjustedScore / 20) * 100));
  const topThreeAxes = [...result.axisScores].sort((a, b) => b.score - a.score);
  const highlightAxes = [
    ...topThreeAxes.filter((axis) => axis.axis !== result.bottleneck.axis).slice(0, 2),
    ...topThreeAxes.filter((axis) => axis.axis === result.bottleneck.axis),
  ].slice(0, 3);

  const headingByType = {
    realistic: "Mục tiêu rất khả thi",
    challenging: "Làm được, nếu bạn thu nhỏ một chút",
    too_ambitious: "Nên thu gọn một chút để chắc thắng",
  }[result.type];

  const recommendations = [
    {
      title: "Chuẩn bị bệ đỡ",
      description: getPrePlanAction(result.bottleneck),
    },
    {
      title: "Tuần 1 khởi động nhẹ",
      description: result.firstWeekGuidance || "Thu hẹp còn 2–3 kết quả rõ ràng cho tuần đầu.",
    },
    {
      title: "Chỉnh quy mô mục tiêu",
      description: result.scopeRecommendation || result.recommendation,
    },
  ];

  return (
    <section className="space-y-6" aria-labelledby="feasibility-result-title">
      <header className="space-y-2">
        <h1
          id="feasibility-result-title"
          className="font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]"
        >
          {headingByType}
        </h1>
        <p className="text-[16px] leading-relaxed text-app-ink-muted">
          {result.summary} Cán cân khả thi: <strong className="font-semibold text-app-ink">{scorePercent}%</strong>.
        </p>
      </header>

      {/* Top 3 summary dimension rows (matches mockup 23) */}
      <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
        {highlightAxes.map((axis) => {
          const isWeak = axis.score <= 2 || axis.axis === result.bottleneck.axis;
          return (
            <div key={axis.axis} className="flex items-center gap-3.5 px-4 py-3.5 sm:px-5">
              {isWeak ? (
                <AlertTriangle className="size-6 shrink-0 text-app-status-warning" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-6 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-app-ink">{axis.label}</p>
                <p className="mt-0.5 text-[14px] text-app-ink-muted">{axis.diagnostic}</p>
              </div>
              <span
                className={`shrink-0 font-serif text-[16px] font-bold tabular-nums ${
                  isWeak ? "text-app-status-warning" : "text-app-ink"
                }`}
              >
                {axis.score}/{axis.maxScore}
              </span>
            </div>
          );
        })}
      </div>

      {/* Recommendations + collapsible 7-dimension breakdown */}
      <Collapsible defaultOpen={false} className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-[20px] font-semibold tracking-[-0.015em] text-app-ink">
            Nên chỉnh gì trước khi bắt đầu?
          </h2>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="inline-flex min-h-10 shrink-0 items-center gap-1 text-[14px] font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            >
              <span>Xem đủ 7 khía cạnh</span>
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          </CollapsibleTrigger>
        </div>

        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          {recommendations.map((rec, index) => (
            <div key={rec.title} className="flex items-start gap-4 px-4 py-3.5 sm:px-5">
              <span className="w-5 shrink-0 font-serif text-[20px] font-bold text-app-accent">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-app-ink">{rec.title}</p>
                <p className="mt-0.5 text-[14px] leading-relaxed text-app-ink-muted">{rec.description}</p>
              </div>
            </div>
          ))}
        </div>

        <CollapsibleContent className="space-y-4 pt-2 data-[state=closed]:hidden">
          <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
            {result.axisScores.map((axis) => (
              <div key={`full-${axis.axis}`} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-app-ink">{axis.label}</p>
                  <p className="text-[13px] text-app-ink-muted">{axis.diagnostic}</p>
                </div>
                <span className="shrink-0 font-serif text-[15px] font-bold tabular-nums text-app-ink">
                  {axis.score}/{axis.maxScore}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-card border border-app-line bg-app-surface p-4 text-[14px] text-app-ink-soft">
            <p className="text-[13px] font-semibold text-app-ink-muted">Mục tiêu SMART của bạn</p>
            <p className="mt-1 font-semibold text-app-ink">{pendingGoal.specific}</p>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
