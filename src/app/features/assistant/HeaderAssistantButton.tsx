import { X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { OwlBadge } from "@/app/components/shared/MascotArtwork";
import { Button } from "@/app/components/ui/button";
import { getAssistantNudgeSnapshot, subscribeAssistantNudge } from "./assistantNudgeStore";

interface HeaderAssistantButtonProps {
  variant: "desktop" | "mobile";
  onOpenAssistant: () => void;
  /** Render the anchored proactive nudge bubble under this button instance. */
  showNudgeBubble?: boolean;
}

export function HeaderAssistantButton({
  variant,
  onOpenAssistant,
  showNudgeBubble = true,
}: HeaderAssistantButtonProps) {
  const { nudge, isOpen, dismissNudge, actOnNudge } = useSyncExternalStore(
    subscribeAssistantNudge,
    getAssistantNudgeSnapshot,
    getAssistantNudgeSnapshot,
  );

  const hasActiveNudge = Boolean(nudge?.active && !isOpen);
  const shouldRenderBubble = showNudgeBubble && hasActiveNudge && nudge;

  const handleTriggerClick = () => {
    onOpenAssistant();
  };

  const handleActionClick = () => {
    if (!nudge) return;
    if (nudge.route || nudge.href) {
      actOnNudge();
      return;
    }
    actOnNudge();
    onOpenAssistant();
  };

  return (
    <div className="relative">
      {variant === "desktop" ? (
        <button
          type="button"
          onClick={handleTriggerClick}
          aria-label="Hỏi Cú — Mở trợ lý AI"
          className="relative inline-flex h-10 items-center gap-2 rounded-[10px] border border-app-line bg-app-surface pl-[7px] pr-3.5 text-[15px] font-semibold text-app-accent transition-colors hover:border-app-line-strong hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          <OwlBadge size={28} />
          <span>Hỏi Cú</span>
          {hasActiveNudge ? (
            <span
              data-testid="assistant-header-nudge-dot"
              aria-hidden="true"
              className="absolute -right-1 -top-1 size-3 rounded-full bg-app-status-warning ring-2 ring-app-surface"
            />
          ) : null}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleTriggerClick}
          aria-label="Hỏi Cú — Mở trợ lý AI"
          className="relative flex size-11 items-center justify-center rounded-[10px] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          <OwlBadge size={32} />
          {hasActiveNudge ? (
            <span
              data-testid="assistant-header-nudge-dot"
              aria-hidden="true"
              className="absolute right-1 top-1 size-3 rounded-full bg-app-status-warning ring-2 ring-app-surface"
            />
          ) : null}
        </button>
      )}

      {shouldRenderBubble ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="assistant-header-nudge"
          className="absolute right-0 top-full z-50 mt-2 w-[min(300px,calc(100vw-24px))] rounded-card border border-app-line bg-app-surface p-3.5 text-left text-app-ink shadow-app-lg"
        >
          <div className="flex items-start gap-2.5">
            <div className="min-w-0 flex-1">
              {nudge.title ? (
                <p className="text-[13px] font-semibold text-app-accent">{nudge.title}</p>
              ) : null}
              <p className="mt-0.5 text-[14px] leading-snug text-app-ink">{nudge.message}</p>
            </div>
            <button
              type="button"
              onClick={dismissNudge}
              aria-label="Ẩn gợi ý"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={dismissNudge} className="h-9 px-3 text-[13px]">
              Để sau
            </Button>
            <Button type="button" size="sm" onClick={handleActionClick} className="h-9 px-3 text-[13px]">
              {nudge.actionLabel || "Mở Cú"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface HeaderAssistantNudgeBarProps {
  onOpenAssistant: () => void;
}

/**
 * In-flow proactive nudge bubble placed right below the top bar so it stays
 * visually anchored beneath "Hỏi Cú" without overlapping page titles or primary CTAs
 * on desktop (1440px) or mobile (390px / 768px).
 */
export function HeaderAssistantNudgeBar({ onOpenAssistant }: HeaderAssistantNudgeBarProps) {
  const { nudge, isOpen, dismissNudge, actOnNudge } = useSyncExternalStore(
    subscribeAssistantNudge,
    getAssistantNudgeSnapshot,
    getAssistantNudgeSnapshot,
  );

  if (!nudge?.active || isOpen) return null;

  const handleActionClick = () => {
    if (nudge.route || nudge.href) {
      actOnNudge();
      return;
    }
    actOnNudge();
    onOpenAssistant();
  };

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pt-2 lg:px-12">
      <div
        role="status"
        aria-live="polite"
        data-testid="assistant-header-nudge"
        className="ml-auto flex flex-col gap-2.5 rounded-card border border-app-line bg-app-surface px-4 py-3 text-left text-app-ink shadow-app-sm sm:flex-row sm:items-center sm:justify-between lg:max-w-[540px]"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <OwlBadge size={24} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            {nudge.title ? (
              <p className="text-[12px] font-semibold text-app-accent">{nudge.title}</p>
            ) : null}
            <p className="text-[13.5px] leading-snug text-app-ink">{nudge.message}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={dismissNudge} className="h-9 px-2.5 text-[13px]">
            Để sau
          </Button>
          <Button type="button" size="sm" onClick={handleActionClick} className="h-9 px-3 text-[13px]">
            {nudge.actionLabel || "Mở Cú"}
          </Button>
          <button
            type="button"
            onClick={dismissNudge}
            aria-label="Ẩn gợi ý"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
