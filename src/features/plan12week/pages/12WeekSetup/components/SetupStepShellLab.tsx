import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/app/components/ui/use-reduced-motion";
import { cn } from "@/app/components/ui/utils";
import { useScrollToTopOnChange } from "@/app/hooks/useScrollToTopOnChange";
import { STEPS } from "../constantsLab";

interface SetupStepShellProps {
  title: string;
  description: ReactNode;
  whyThisMatters?: ReactNode;
  currentStep: number;
  stepCount: number;
  children: ReactNode;
  onBack: () => void;
  onNext: () => void;
  onSubmit: () => void | Promise<void>;
  onJumpToStep?: (stepIndex: number) => void;
  stepError?: string | null;
  isNextDisabled?: boolean;
  isSubmitDisabled?: boolean;
  nextButtonLabel?: string;
  /** Hide inline/fixed action bars when parent GuidedFlowShell renders them in its sticky footer. */
  hideActionBar?: boolean;
}

export function SetupStepShellLab({
  title,
  description,
  currentStep,
  stepCount,
  children,
  onBack,
  onNext,
  onSubmit,
  onJumpToStep,
  stepError,
  isNextDisabled = false,
  isSubmitDisabled = false,
  nextButtonLabel = "Tiếp tục",
  hideActionBar = false,
}: SetupStepShellProps) {
  const isLastStep = currentStep >= stepCount - 1;
  const stepShellRef = useRef<HTMLElement | null>(null);
  const titleFocusRef = useRef<HTMLHeadingElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMobileActionBar, setShowMobileActionBar] = useState(true);
  const completedSteps = STEPS.slice(0, currentStep);
  const mobileProgressLabel = `Phần ${currentStep + 1} trên ${stepCount}`;

  const handleSubmitClick = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await Promise.resolve(onSubmit());
    } finally {
      setIsSubmitting(false);
    }
  };

  useScrollToTopOnChange(currentStep, {
    targetRef: stepShellRef,
    focusRef: titleFocusRef,
  });

  useEffect(() => {
    const updateMobileActionBar = () => {
      setShowMobileActionBar(window.innerWidth < 640);
    };

    updateMobileActionBar();
    window.addEventListener("resize", updateMobileActionBar);
    return () => window.removeEventListener("resize", updateMobileActionBar);
  }, []);

  return (
    <>
      <section
        data-twelve-week-setup-shell
        ref={stepShellRef}
        className={cn(
          "space-y-6",
          hideActionBar ? "pb-2" : "pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pb-5 md:pb-6",
        )}
        aria-labelledby="twelve-week-step-title"
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-medium text-app-ink-muted">
              Phần {currentStep + 1} trên {stepCount}
            </p>

            {/* Clean jump-back links only for completed parts (no redundant 1-4 circle row) */}
            {onJumpToStep && completedSteps.length > 0 ? (
              <nav
                aria-label="Quay lại phần đã làm"
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-app-ink-muted"
              >
                <span>Quay lại:</span>
                {completedSteps.map((step, index) => (
                  <span key={step.id} className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToStep(index)}
                      aria-label={`Đi tới bước ${index + 1}: ${step.label}`}
                      className="font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
                    >
                      {step.label}
                    </button>
                    {index < completedSteps.length - 1 ? <span aria-hidden="true">·</span> : null}
                  </span>
                ))}
              </nav>
            ) : null}
          </div>

          <h2
            id="twelve-week-step-title"
            ref={titleFocusRef}
            tabIndex={-1}
            className="break-words font-serif text-[28px] font-bold leading-tight tracking-[-0.025em] text-app-ink focus:outline-none sm:text-[34px]"
          >
            {title}
          </h2>
          <div className="max-w-[62ch] break-words text-[15px] leading-relaxed text-app-ink-muted">
            {description}
          </div>
        </div>

        <div className="space-y-4">
          {children}
          {stepError ? (
            <div
              data-twelve-week-step-feedback
              role="alert"
              className="rounded-card border border-app-status-error/30 bg-app-status-error/10 px-4 py-3 text-[13px] font-medium text-app-status-error"
            >
              {stepError}
            </div>
          ) : null}
        </div>

        {/* Desktop navigation bar (shown when rendered standalone without GuidedFlowShell footer) */}
        {hideActionBar ? null : (
          <div className="hidden items-center justify-between gap-3 border-t border-app-line pt-6 sm:flex">
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2.5 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              onClick={onBack}
              disabled={isSubmitting}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Quay lại</span>
            </button>

            {isLastStep ? (
              <button
                type="button"
                aria-label="Bắt đầu kế hoạch"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-6 py-2.5 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                onClick={handleSubmitClick}
                disabled={isSubmitting || isSubmitDisabled}
                aria-busy={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className={prefersReducedMotion ? "size-4" : "size-4 animate-spin"} aria-hidden="true" />
                ) : null}
                <span>{isSubmitting ? "Đang khởi tạo..." : "Bắt đầu kế hoạch"}</span>
              </button>
            ) : (
              <button
                type="button"
                aria-label={nextButtonLabel}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-6 py-2.5 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                onClick={onNext}
                disabled={isNextDisabled}
              >
                <span className="min-w-0 whitespace-normal break-words text-center leading-tight">
                  {nextButtonLabel}
                </span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* Fixed mobile action bar (shown when rendered standalone without GuidedFlowShell footer) */}
      {hideActionBar ? null : (
        <div
          data-twelve-week-mobile-action-bar
          className={cn(
            "fixed bottom-0 left-0 right-0 z-40 border-t border-app-line bg-app-surface/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2.5 backdrop-blur-md transition-transform duration-200 sm:hidden",
            showMobileActionBar ? "translate-y-0" : "translate-y-full",
          )}
        >
          <div className="mx-auto flex w-full max-w-[42rem] flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-app-ink-muted">{mobileProgressLabel}</span>
              {stepError ? <span className="font-semibold text-app-status-error">Cần kiểm tra</span> : null}
            </div>
            <div className="flex w-full gap-2.5">
              <button
                type="button"
                aria-label="Quay lại"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                onClick={onBack}
                disabled={isSubmitting}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span className="sr-only">Quay lại</span>
              </button>

              {isLastStep ? (
                <button
                  type="button"
                  aria-label="Bắt đầu kế hoạch"
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-5 py-2.5 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  onClick={handleSubmitClick}
                  disabled={isSubmitting || isSubmitDisabled}
                  aria-busy={isSubmitting}
                >
                  {isSubmitting ? (
                    <Loader2 className={prefersReducedMotion ? "size-4" : "size-4 animate-spin"} aria-hidden="true" />
                  ) : null}
                  <span className="min-w-0 whitespace-normal break-words text-center leading-tight">
                    {isSubmitting ? "Đang khởi tạo..." : "Bắt đầu kế hoạch"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={nextButtonLabel}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-5 py-2.5 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  onClick={onNext}
                  disabled={isNextDisabled}
                >
                  <span className="min-w-0 whitespace-normal break-words text-center leading-tight">
                    {nextButtonLabel}
                  </span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
