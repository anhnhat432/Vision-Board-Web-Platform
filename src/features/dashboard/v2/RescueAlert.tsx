import { AlertTriangle, X } from "lucide-react";

import { Button } from "@/app/components/ui/button";
import type { RescueTrigger } from "@/app/utils/storage-types";

interface RescueAlertProps {
  trigger: RescueTrigger;
  ctaLabel: string;
  onAction: () => void;
  onDismiss: () => void;
  onVisible?: () => void;
}

export function RescueAlert({ trigger, ctaLabel, onAction, onDismiss, onVisible }: RescueAlertProps) {
  return (
    <section
      className="rounded-card border border-app-line bg-[var(--app-status-warning-soft)] p-4 sm:px-5"
      aria-label="Cảnh báo tuần này"
      onAnimationStart={onVisible}
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[var(--app-radius-control)] bg-app-surface text-app-status-warning border border-app-line"
            aria-hidden="true"
          >
            <AlertTriangle className="size-[18px]" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-snug text-app-ink">{trigger.headline}</p>
            <p className="mt-0.5 text-[14px] leading-normal text-app-ink-muted">{trigger.detail}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            size="sm"
            onClick={onAction}
            className="min-h-10 border-transparent bg-app-status-warning text-white hover:bg-app-status-warning/90 focus-visible:ring-app-status-warning/40 dark:text-[var(--app-ink-on-accent)]"
          >
            {ctaLabel}
          </Button>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex size-10 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface text-app-ink-muted transition-colors duration-150 hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            aria-label="Đóng thông báo"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
