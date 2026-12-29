import { AlertTriangle, CheckCircle2, ChevronDown, CircleAlert, Lightbulb } from "lucide-react";
import { type KeyboardEvent, type ReactNode, type RefObject, useState } from "react";
import { SMART_STEPS } from "../constants";
import type { SMARTData, SmartStepDefinition, SmartStepKey } from "../types";

export interface QualityFeedbackSummary {
  level: string;
  overallScore: number;
  warnings: string[];
  suggestions: string[];
  canProceedToFeasibility?: boolean;
}

interface SmartGoalStepShellProps {
  step: SmartStepDefinition;
  headingRef: RefObject<HTMLHeadingElement | null>;
  starterPreview?: string;
  showReview: boolean;
  currentStepError: string | null;
  currentStepSoftWarning: string | null;
  qualityFeedback: QualityFeedbackSummary | null;
  smartData: SMARTData;
  onApplyStarter: (customText?: string) => void;
  onJumpToStep: (stepKey: SmartStepKey) => void;
  children: ReactNode;
}

function lowerFirstForInline(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length < 2) return trimmed.toLowerCase();
  const secondChar = trimmed.charAt(1);
  // Keep acronyms like IELTS, OKR, CV intact; lowercase regular sentence-cased Vietnamese words.
  if (secondChar === secondChar.toUpperCase() && secondChar !== secondChar.toLowerCase()) {
    return trimmed;
  }
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function formatMeasurableSegment(metricNameRaw: string, targetRaw: string): string | null {
  const metricName = metricNameRaw.trim();
  const target = targetRaw.trim();
  if (!metricName && !target) return null;

  const openIdx = metricName.lastIndexOf("(");
  const closeIdx = metricName.lastIndexOf(")");
  let baseName = metricName;
  let unit = "";
  if (openIdx !== -1 && closeIdx > openIdx) {
    baseName = metricName.slice(0, openIdx).trim();
    unit = metricName.slice(openIdx + 1, closeIdx).trim();
  }

  if (target && unit) {
    return `đo bằng ${target} ${lowerFirstForInline(unit)}`;
  }

  if (target && baseName) {
    const cleanedBase = lowerFirstForInline(baseName).replace(/^số\s+/i, "");
    return `đo bằng ${target} ${cleanedBase}`;
  }

  if (target) {
    return `đạt mốc ${target}`;
  }

  return `đo bằng ${lowerFirstForInline(baseName)}`;
}

function buildSentenceSegment(key: SmartStepKey, smartData: SMARTData): string | null {
  switch (key) {
    case "specific": {
      const value = smartData.specific.goal_statement.trim().replace(/[.。]+$/, "");
      return value ? lowerFirstForInline(value) : null;
    }
    case "measurable":
      return formatMeasurableSegment(smartData.measurable.metric_name, smartData.measurable.target_value);
    case "achievable": {
      const hours = smartData.achievable.weekly_time_commitment_hours.trim();
      return hours ? `dành ${hours} giờ mỗi tuần` : null;
    }
    case "relevant": {
      const reason = smartData.relevant.motivation_reason.trim().replace(/[.。]+$/, "");
      if (!reason) return null;
      const lower = lowerFirstForInline(reason).replace(/^(vì|để)\s+/i, "");
      return `vì ${lower}`;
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

const QUALITY_LEVEL_LABELS: Record<string, { label: string; tone: "good" | "warn" | "weak" }> = {
  strong: { label: "Mục tiêu đã khá rõ ràng", tone: "good" },
  clear: { label: "Mục tiêu đã khá rõ ràng", tone: "good" },
  good: { label: "Mục tiêu đã khá rõ ràng", tone: "good" },
  fair: { label: "Cần làm rõ thêm vài điểm", tone: "warn" },
  moderate: { label: "Cần làm rõ thêm vài điểm", tone: "warn" },
  needs_work: { label: "Cần làm rõ thêm trước khi chạy", tone: "weak" },
  weak: { label: "Cần làm rõ thêm trước khi chạy", tone: "weak" },
};

/**
 * Clean single-column SMART step layout matching mockups 17–21.
 * Shows the question, form fields, validation/soft hints, compact step-5 quality feedback,
 * and an inline flowing live goal sentence card.
 */
export function SmartGoalStepShell({
  step,
  headingRef,
  starterPreview,
  showReview,
  currentStepError,
  currentStepSoftWarning,
  qualityFeedback,
  smartData,
  onApplyStarter,
  onJumpToStep,
  children,
}: SmartGoalStepShellProps) {
  const [showAllFeedback, setShowAllFeedback] = useState(false);

  const handleSegmentKeyDown = (event: KeyboardEvent<HTMLSpanElement>, stepKey: SmartStepKey) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onJumpToStep(stepKey);
    }
  };

  const feedbackItems = qualityFeedback
    ? [
        ...qualityFeedback.warnings.map((text) => ({ kind: "warning" as const, text })),
        ...qualityFeedback.suggestions.map((text) => ({ kind: "suggestion" as const, text })),
      ]
    : [];
  const primaryFeedback = feedbackItems.slice(0, 2);
  const extraFeedback = feedbackItems.slice(2);
  const qualityMeta = qualityFeedback
    ? (QUALITY_LEVEL_LABELS[qualityFeedback.level] ?? {
        label: `Độ rõ mục tiêu: ${Math.round(qualityFeedback.overallScore)}/100`,
        tone: qualityFeedback.overallScore >= 75 ? "good" : "warn",
      })
    : null;

  return (
    <div data-smart-goal-shell className="space-y-5">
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

      {/* Single compact starter action */}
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

      {/* Compact quality feedback on Step 5 (restores QualityFeedbackPanel signal concisely) */}
      {showReview && qualityFeedback && qualityMeta ? (
        <section
          data-testid="smart-quality-feedback"
          aria-label="Góp ý độ rõ mục tiêu"
          className="space-y-3 rounded-card border border-app-line bg-app-surface p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {qualityMeta.tone === "good" ? (
                <CheckCircle2 className="size-4.5 shrink-0 text-app-accent" aria-hidden="true" />
              ) : (
                <AlertTriangle className="size-4.5 shrink-0 text-app-status-warning" aria-hidden="true" />
              )}
              <p className="text-[14px] font-semibold text-app-ink">{qualityMeta.label}</p>
            </div>
            <span className="text-[13px] font-semibold tabular-nums text-app-ink-muted">
              {Math.round(qualityFeedback.overallScore)}/100
            </span>
          </div>

          {primaryFeedback.length > 0 ? (
            <ul className="space-y-2 text-[13.5px] leading-relaxed text-app-ink-soft">
              {primaryFeedback.map((item) => (
                <li key={`${item.kind}-${item.text}`} className="flex items-start gap-2">
                  {item.kind === "warning" ? (
                    <AlertTriangle className="mt-1 size-3.5 shrink-0 text-app-status-warning" aria-hidden="true" />
                  ) : (
                    <Lightbulb className="mt-1 size-3.5 shrink-0 text-app-accent" aria-hidden="true" />
                  )}
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13.5px] text-app-ink-muted">
              Mục tiêu đã có đủ kết quả, con số, thời lượng và thời hạn để chuyển sang bước tiếp theo.
            </p>
          )}

          {extraFeedback.length > 0 ? (
            <div className="space-y-2 border-t border-app-line pt-2.5">
              <button
                type="button"
                aria-expanded={showAllFeedback}
                onClick={() => setShowAllFeedback((prev) => !prev)}
                className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
              >
                <span>{showAllFeedback ? "Ẩn bớt góp ý" : `Xem thêm góp ý (${extraFeedback.length})`}</span>
                <ChevronDown
                  className={showAllFeedback ? "size-4 rotate-180 transition-transform" : "size-4 transition-transform"}
                  aria-hidden="true"
                />
              </button>

              {showAllFeedback ? (
                <ul className="space-y-2 text-[13.5px] leading-relaxed text-app-ink-soft">
                  {extraFeedback.map((item) => (
                    <li key={`extra-${item.kind}-${item.text}`} className="flex items-start gap-2">
                      {item.kind === "warning" ? (
                        <AlertTriangle className="mt-1 size-3.5 shrink-0 text-app-status-warning" aria-hidden="true" />
                      ) : (
                        <Lightbulb className="mt-1 size-3.5 shrink-0 text-app-accent" aria-hidden="true" />
                      )}
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Inline flowing live goal sentence preview (no mid-sentence line breaks or stranded commas) */}
      <section
        aria-label="Câu mục tiêu hiện tại"
        className="space-y-2 rounded-card border border-app-line bg-app-surface p-5"
      >
        <p className="text-[13px] font-medium text-app-ink-muted">Mục tiêu của bạn</p>
        <p className="text-[17px] leading-[1.65] text-app-ink">
          {"Tôi sẽ "}
          {SMART_STEPS.map((item, idx) => {
            const filled = buildSentenceSegment(item.key, smartData);
            const isLast = idx === SMART_STEPS.length - 1;
            return (
              <span key={item.key}>
                {/* biome-ignore lint/a11y/useSemanticElements: native <button> forces inline-block in Chromium and breaks inline sentence flow */}
                <span
                  role="button"
                  tabIndex={0}
                  onClick={() => onJumpToStep(item.key)}
                  onKeyDown={(event) => handleSegmentKeyDown(event, item.key)}
                  className={
                    filled
                      ? "cursor-pointer rounded-sm font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                      : "cursor-pointer rounded-sm border-b-2 border-dotted border-app-ink-muted text-app-ink-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  }
                >
                  {filled ?? PLACEHOLDER_LABELS[item.key]}
                </span>
                {isLast ? "." : ", "}
              </span>
            );
          })}
        </p>
      </section>
    </div>
  );
}
