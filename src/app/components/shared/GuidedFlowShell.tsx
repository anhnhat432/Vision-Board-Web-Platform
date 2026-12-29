import { Check, Compass, X } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect } from "react";
import { Link } from "react-router";
import { BrandLogo, MamArtwork } from "./MascotArtwork";
import { Button } from "../ui/button";

export interface GuidedGuideContextValue {
  openGuide: () => void;
  hasUnseen: boolean;
  registerGuideSlot?: (active: boolean) => void;
}

export const GuidedGuideContext = createContext<GuidedGuideContextValue | null>(null);

export const GUIDED_FLOW_STEPS = [
  { step: 1, label: "Cân bằng", path: "/onboarding" },
  { step: 2, label: "Trọng tâm", path: "/life-insight" },
  { step: 3, label: "Mục tiêu", path: "/smart-goal-setup" },
  { step: 4, label: "Kiểm tra", path: "/feasibility" },
  { step: 5, label: "Kế hoạch", path: "/12-week-setup" },
] as const;

export type GuidedFlowStepNumber = 1 | 2 | 3 | 4 | 5;

interface GuidedFlowShellProps {
  /** 1=Cân bằng, 2=Trọng tâm, 3=Mục tiêu, 4=Kiểm tra, 5=Kế hoạch */
  step: GuidedFlowStepNumber;
  /** Optional status text on the right (e.g. "Đã lưu", "Đang lưu..."). Omit/null to hide. */
  savedLabel?: string | null;
  /** Exit handler (default navigates home via Link if omitted). */
  onExit?: () => void;
  /** Wider body container for 2-column screens (12, 15). */
  wide?: boolean;
  /** Optional sticky bottom footer bar content (Back + Primary Next). */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Shared chrome for the 5-step guided setup funnel (screens 12, 13, 15, 17–27).
 * Matches `.ft`, `.steps`, `.ms5`, `.fb`, `.ff` in design-mockup/source/style.css.
 */
export function GuidedFlowShell({
  step,
  savedLabel,
  onExit,
  wide = false,
  footer,
  children,
}: GuidedFlowShellProps) {
  const activeStepMeta = GUIDED_FLOW_STEPS[step - 1];
  const guideContext = useContext(GuidedGuideContext);
  const registerGuideSlot = guideContext?.registerGuideSlot;

  useEffect(() => {
    registerGuideSlot?.(true);
    return () => {
      registerGuideSlot?.(false);
    };
  }, [registerGuideSlot]);

  return (
    <div className="flex min-h-screen flex-col bg-app-bg">
      {/* Top flow header */}
      <header className="sticky top-0 z-30 border-b border-app-line bg-app-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-4 lg:px-10">
          <Link
            to="/"
            aria-label="Về trang chủ Dear Our Future"
            className="inline-flex shrink-0 items-center rounded-[10px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            <BrandLogo compact />
          </Link>

          {/* Desktop 5-step stepper */}
          <nav aria-label="Tiến độ 5 bước thiết lập" className="hidden items-center gap-6 lg:flex">
            {GUIDED_FLOW_STEPS.map((item) => {
              const isDone = item.step < step;
              const isCurrent = item.step === step;
              return (
                <div
                  key={item.step}
                  aria-current={isCurrent ? "step" : undefined}
                  className="inline-flex items-center gap-2 text-[14px]"
                >
                  <span
                    aria-hidden="true"
                    className={
                      isDone
                        ? "flex size-6 items-center justify-center rounded-full bg-app-accent-soft text-app-accent"
                        : isCurrent
                          ? "flex size-6 items-center justify-center rounded-full bg-app-accent text-[12px] font-bold text-[var(--app-ink-on-accent)]"
                          : "flex size-6 items-center justify-center rounded-full border border-app-line text-[12px] font-semibold text-app-ink-muted"
                    }
                  >
                    {isDone ? <Check className="size-3.5" strokeWidth={2.5} /> : item.step}
                  </span>
                  <span
                    className={
                      isCurrent
                        ? "font-semibold text-app-ink"
                        : isDone
                          ? "font-medium text-app-ink-soft"
                          : "font-medium text-app-ink-muted"
                    }
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </nav>

          {/* Right: saved badge + optional guide icon + exit button */}
          <div className="flex shrink-0 items-center gap-2">
            {savedLabel ? (
              <span className="text-[13px] font-medium text-app-ink-muted" role="status" aria-live="polite">
                {savedLabel}
              </span>
            ) : null}
            {guideContext ? (
              <button
                type="button"
                onClick={guideContext.openGuide}
                data-screen-guide-anchor="true"
                aria-label="Mở hướng dẫn sử dụng"
                title="Hướng dẫn sử dụng"
                className="relative inline-flex size-10 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              >
                <Compass className="size-4" aria-hidden="true" />
                {guideContext.hasUnseen ? (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-app-accent" aria-hidden="true" />
                ) : null}
              </button>
            ) : null}
            {onExit ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onExit}
                  className="hidden h-10 bg-app-surface px-4 text-[14px] lg:inline-flex"
                >
                  Thoát
                </Button>
                <button
                  type="button"
                  onClick={onExit}
                  aria-label="Thoát"
                  className="inline-flex size-10 items-center justify-center rounded-[10px] text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 lg:hidden"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/"
                  className="hidden h-10 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 lg:inline-flex"
                >
                  Thoát
                </Link>
                <Link
                  to="/"
                  aria-label="Thoát"
                  className="inline-flex size-10 items-center justify-center rounded-[10px] text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 lg:hidden"
                >
                  <X className="size-5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile 5-segment progress strip */}
        <div className="border-t border-app-line bg-app-surface px-5 py-2.5 lg:hidden">
          <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
            {GUIDED_FLOW_STEPS.map((item) => (
              <div
                key={`mstep-${item.step}`}
                className={
                  item.step <= step
                    ? "h-1 rounded-full bg-app-accent"
                    : "h-1 rounded-full bg-app-line"
                }
              />
            ))}
          </div>
          <p className="mt-1.5 text-[13px] font-medium text-app-ink-muted">
            Bước {step}/5: <span className="font-semibold text-app-ink">{activeStepMeta.label}</span>
          </p>
        </div>
      </header>

      {/* Main flow body */}
      <div
        className={`mx-auto flex w-full flex-1 flex-col px-5 py-7 lg:px-8 lg:py-12 ${
          wide ? "max-w-[1040px]" : "max-w-[680px]"
        }`}
      >
        {children}
      </div>

      {/* Sticky bottom footer bar */}
      {footer ? (
        <div className="sticky bottom-0 z-20 border-t border-app-line bg-app-surface/95 backdrop-blur">
          <div
            className={`mx-auto flex w-full items-center justify-between gap-3 px-5 py-3.5 lg:px-8 lg:py-4 ${
              wide ? "max-w-[1040px]" : "max-w-[680px]"
            }`}
          >
            {footer}
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface GuidedFlowLockedGateProps {
  step: GuidedFlowStepNumber;
  title: string;
  description: string;
  primaryLabel?: string;
  onPrimaryAction: () => void;
  secondaryLabel?: string;
  onSecondaryAction: () => void;
}

/**
 * Shared locked/prerequisite gate screen (mockups 15-khoa, 17-khoa, 22-khoa, 24-khoa).
 */
export function GuidedFlowLockedGate({
  step,
  title,
  description,
  primaryLabel = "Bắt đầu chấm điểm",
  onPrimaryAction,
  secondaryLabel = "Về Trang chính",
  onSecondaryAction,
}: GuidedFlowLockedGateProps) {
  return (
    <GuidedFlowShell step={step} onExit={onSecondaryAction}>
      <div className="flex flex-1 flex-col items-start justify-center gap-6 py-8">
        <MamArtwork width={84} className="shrink-0" />
        <div className="space-y-2.5">
          <h1 className="font-serif text-[30px] font-bold leading-[1.14] tracking-[-0.025em] text-app-ink lg:text-[36px]">
            {title}
          </h1>
          <p className="max-w-[520px] text-[16px] leading-relaxed text-app-ink-muted">{description}</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button type="button" size="lg" onClick={onPrimaryAction}>
            {primaryLabel}
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={onSecondaryAction}>
            {secondaryLabel}
          </Button>
        </div>
      </div>
    </GuidedFlowShell>
  );
}
