import { ArrowLeft } from "lucide-react";
import type { Ref } from "react";
import { soundService } from "@/app/services/soundService";
import { Button } from "../../../components/ui/button";
import { Label } from "../../../components/ui/label";
import { RadioGroup, RadioGroupItem } from "../../../components/ui/radio-group";
import { cn } from "../../../components/ui/utils";
import { resolveFieldErrorDisplay } from "../../../utils/field-error-display";
import type { Question } from "../types";

interface FeasibilityStepShellProps {
  currentQuestion: Question;
  currentStep: number;
  totalSteps: number;
  answeredQuestionCount?: number;
  selectedAnswer: string | undefined;
  onAnswerChange: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
  targetRef: Ref<HTMLDivElement>;
  headingRef: Ref<HTMLHeadingElement>;
  /** Hide inline action bar when parent GuidedFlowShell renders it in sticky footer. */
  hideActionBar?: boolean;
}

/**
 * Clean single-column feasibility question step matching mockup 22.
 * Preserves all accessibility hooks and mobile/desktop navigation contracts.
 */
export function FeasibilityStepShell({
  currentQuestion,
  currentStep,
  totalSteps,
  selectedAnswer,
  onAnswerChange,
  onBack,
  onNext,
  targetRef,
  headingRef,
  hideActionBar = false,
}: FeasibilityStepShellProps) {
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === totalSteps - 1;

  const handleAnswerSelect = (value: string) => {
    soundService.click();
    onAnswerChange(value);
  };

  const selectedOptionData = currentQuestion.options.find((opt) => opt.value === selectedAnswer);
  const answerError = resolveFieldErrorDisplay(selectedAnswer ?? "", [{ kind: "required" }], {
    forceShow: true,
    messages: { required: "Chọn một lựa chọn phù hợp để tiếp tục." },
  });

  return (
    <section
      data-feasibility-step-shell
      ref={targetRef}
      className="space-y-5"
      aria-labelledby={`feasibility-question-${currentQuestion.id}`}
    >
      <header className="space-y-1.5">
        <p className="text-[14px] text-app-ink-muted">
          Câu {currentStep + 1} trên {totalSteps}
        </p>
        <h1
          ref={headingRef}
          id={`feasibility-question-${currentQuestion.id}`}
          tabIndex={-1}
          className="font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink focus:outline-none lg:text-[36px]"
        >
          {currentQuestion.question}
        </h1>
        <p
          id={`feasibility-question-${currentQuestion.id}-helper`}
          className="text-[16px] leading-relaxed text-app-ink-muted"
        >
          {currentQuestion.helper}
        </p>
      </header>

      <RadioGroup
        value={selectedAnswer}
        onValueChange={handleAnswerSelect}
        aria-labelledby={`feasibility-question-${currentQuestion.id}`}
        aria-describedby={`feasibility-question-${currentQuestion.id}-helper`}
        className="flex flex-col gap-2.5"
      >
        {currentQuestion.options.map((option) => {
          const isSelected = selectedAnswer === option.value;
          return (
            <Label
              key={option.value}
              htmlFor={`feasibility-${currentQuestion.id}-${option.value}`}
              className={cn(
                "flex min-h-[58px] cursor-pointer items-center gap-3.5 rounded-card border px-4 py-3.5 text-[15px] transition-colors focus-within:ring-2 focus-within:ring-app-accent/40 sm:px-5",
                isSelected
                  ? "border-2 border-app-accent bg-app-surface font-semibold text-app-ink"
                  : "border-app-line bg-app-surface font-medium text-app-ink hover:border-app-line-strong",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                  isSelected ? "border-app-accent" : "border-app-ink-muted/50",
                )}
              >
                {isSelected ? <span className="size-2.5 rounded-full bg-app-accent" /> : null}
              </span>
              <RadioGroupItem
                value={option.value}
                id={`feasibility-${currentQuestion.id}-${option.value}`}
                className="sr-only"
              />
              <span className="min-w-0 flex-1 leading-snug">{option.label}</span>
            </Label>
          );
        })}
      </RadioGroup>

      {/* Optional compact impact note when an option is chosen */}
      {selectedOptionData?.impact ? (
        <p className="text-[14px] leading-relaxed text-app-ink-soft">
          <strong className="font-semibold text-app-accent">Tác động: </strong>
          {selectedOptionData.impact}
        </p>
      ) : null}

      {answerError.showError ? (
        <p
          data-feasibility-step-feedback
          id={`feasibility-question-${currentQuestion.id}-next-hint`}
          role="status"
          className="text-[13px] font-medium text-app-ink-muted"
        >
          {answerError.message}
        </p>
      ) : null}

      {/* Optional inline action bar for standalone renders; hidden when parent uses GuidedFlowShell footer */}
      {hideActionBar ? null : (
        <div
          data-feasibility-mobile-action-bar
          className="flex items-center justify-between gap-3 border-t border-app-line pt-5"
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              soundService.click();
              onBack();
            }}
            disabled={isFirstStep}
            className="h-11 bg-app-surface px-3 sm:px-4"
            aria-label="Quay lại"
          >
            <ArrowLeft className="size-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Quay lại</span>
          </Button>

          <Button
            type="button"
            size="lg"
            onClick={() => {
              soundService.click();
              onNext();
            }}
            disabled={!selectedAnswer}
            aria-describedby={!selectedAnswer ? `feasibility-question-${currentQuestion.id}-next-hint` : undefined}
          >
            {isLastStep ? "Xem phân tích khả thi" : "Tiếp theo"}
          </Button>
        </div>
      )}
    </section>
  );
}
