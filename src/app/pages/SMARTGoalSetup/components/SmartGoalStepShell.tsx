import { CircleAlert, Lightbulb } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import type { SmartGoalStarter } from "@/app/utils/smart-goal-starters";
import { SMART_STEPS } from "../constants";
import type { GoalClarityItem, SMARTData, SmartGoalSummaryRow, SmartStepDefinition, SmartStepKey } from "../types";

interface QualityFeedbackSummary {
  level: string;
  overallScore: number;
  warnings: string[];
  suggestions: string[];
  canProceedToFeasibility?: boolean;
}

interface SmartGoalStepShellProps {
  stepIndex: number;
  totalSteps: number;
  step: SmartStepDefinition;
  headingRef: RefObject<HTMLHeadingElement | null>;
  starterPreview: string;
  clarityItems: GoalClarityItem[];
  clarityDoneCount: number;
  clarityProgress: number;
  summaryRows: SmartGoalSummaryRow[];
  showReview: boolean;
  currentStepError: string | null;
  currentStepSoftWarning: string | null;
  isCurrentStepValid: boolean;
  qualityFeedback: QualityFeedbackSummary | null;
  smartData: SMARTData;
  smartGoalStarter: SmartGoalStarter;
  onApplyStarter: (customText?: string) => void;
  onJumpToStep: (stepKey: SmartStepKey) => void;
  onBack: () => void;
  onNext: () => void;
  finalPrimaryCtaLabel?: string;
  finalSecondaryCtaLabel?: string;
  onFinalSecondaryAction?: () => void;
  children: ReactNode;
}

function buildSentenceSegment(key: SmartStepKey, smartData: SMARTData): string | null {
  switch (key) {
    case "specific": {
      const value = smartData.specific.goal_statement.trim().replace(/[.。]+$/, "");
      return value || null;
    }
    case "measurable": {
      const metric = smartData.measurable.metric_name.trim();
      const target = smartData.measurable.target_value.trim();
      if (!metric && !target) return null;
      return `đo bằng ${[target, metric].filter(Boolean).join(" ")}`;
    }
    case "achievable": {
      const hours = smartData.achievable.weekly_time_commitment_hours.trim();
      return hours ? `dành ${hours} giờ mỗi tuần` : null;
    }
    case "relevant": {
      const reason = smartData.relevant.motivation_reason.trim().replace(/[.。]+$/, "");
      return reason ? `vì ${reason}` : null;
    }
    case "timeBound": {
      if (smartData.timeBound.mode === "date" && smartData.timeBound.target_date) {
        return `xong trước ${smartData.timeBound.target_date}`;
      }
      const weeks = smartData.timeBound.target_weeks.trim();
      return weeks ? `trong ${weeks} tuần` : null;
    }
  }
}

const PLACEHOLDER_LABELS: Record<SmartStepKey, string> = {
  specific: "kết quả",
  measurable: "con số",
  achievable: "thời gian",
  relevant: "lý do",
  timeBound: "thời hạn",
};

/**
 * Clean single-column SMART step layout matching mockups 17–21.
 * Shows the question, form fields, validation/soft hints, and the live goal sentence card.
 */
export function SmartGoalStepShell({
  step,
  headingRef,
  starterPreview,
  currentStepError,
  currentStepSoftWarning,
  smartData,
  onApplyStarter,
  onJumpToStep,
  children,
}: SmartGoalStepShellProps) {
  return (
    <div data-smart-goal-shell className="space-y-6">
      <header className="space-y-1.5">
        <h1
          id="smart-step-title"
          ref={headingRef}
          tabIndex={-1}
          className="font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink focus:outline-none lg:text-[36px]"
        >
          {step.title}
        </h1>
        <p className="text-[16px] leading-relaxed text-app-ink-muted">{step.description}</p>
      </header>

      {/* Active step inputs */}
      <div className="space-y-4">{children}</div>

      {/* Optional starter suggestion (preserves one-click starter fill) */}
      {starterPreview ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft px-4 py-2.5 text-[13px] text-app-ink-soft">
          <p className="min-w-0 flex-1 leading-snug">
            <span className="font-semibold text-app-accent">Gợi ý mẫu: </span>
            {starterPreview}
          </p>
          <button
            type="button"
            aria-label={`Dùng gợi ý cho bước ${step.label}`}
            onClick={() => onApplyStarter()}
            className="inline-flex min-h-11 shrink-0 items-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-3 py-1.5 text-[13px] font-semibold leading-tight text-app-accent transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            Dùng gợi ý
          </button>
        </div>
      ) : null}

      {/* Inline validation error & soft suggestion */}
      {(currentStepError || currentStepSoftWarning) && (
        <div data-smart-step-feedback className="space-y-3">
          {currentStepError ? (
            <div
              className="flex items-start gap-2.5 rounded-card border border-[color:var(--color-danger-border)] bg-[color:var(--color-danger-bg)] px-4 py-3 text-[14px] text-[color:var(--color-danger-fg)]"
              role="alert"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="font-medium">{currentStepError}</span>
            </div>
          ) : null}

          {currentStepSoftWarning ? (
            <div
              className="flex items-start gap-2.5 rounded-card bg-app-accent-soft px-4 py-3 text-[14px] text-app-ink"
              role="note"
            >
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <p className="leading-relaxed">{currentStepSoftWarning}</p>
            </div>
          ) : null}
        </div>
      )}

      {/* Live goal sentence preview (matches sent(k) in design-mockup/source/s3.js) */}
      <section
        aria-label="Câu mục tiêu hiện tại"
        className="space-y-2 rounded-card border border-app-line bg-app-surface p-5"
      >
        <p className="text-[13px] font-medium text-app-ink-muted">Mục tiêu của bạn</p>
        <p className="text-[17px] leading-[1.65] text-app-ink">
          Tôi sẽ{" "}
          {SMART_STEPS.map((item, idx) => {
            const filled = buildSentenceSegment(item.key, smartData);
            const isLast = idx === SMART_STEPS.length - 1;
            return (
              <span key={item.key}>
                {filled ? (
                  <button
                    type="button"
                    onClick={() => onJumpToStep(item.key)}
                    className="inline cursor-pointer text-left font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  >
                    {filled}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJumpToStep(item.key)}
                    className="inline cursor-pointer border-b-2 border-dotted border-app-ink-muted text-app-ink-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  >
                    {PLACEHOLDER_LABELS[item.key]}
                  </button>
                )}
                {isLast ? "." : ", "}
              </span>
            );
          })}
        </p>
      </section>
    </div>
  );
}
