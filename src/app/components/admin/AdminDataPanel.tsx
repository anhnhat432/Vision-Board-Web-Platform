import { type ReactNode, useId } from "react";

import { cn } from "../ui/utils";
import { adminSurface } from "./tokens";

interface AdminDataPanelProps {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
  className?: string;
  contentClassName?: string;
  /** Hide visible header bar when parent renders its own section title, while keeping aria-labelledby. */
  visuallyHiddenTitle?: boolean;
}

export function AdminDataPanel({
  title,
  description,
  actions,
  children,
  footer,
  busy = false,
  className,
  contentClassName,
  visuallyHiddenTitle = false,
}: AdminDataPanelProps) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={title ? headingId : undefined}
      aria-busy={busy || undefined}
      className={cn("space-y-3.5", className)}
    >
      {title && visuallyHiddenTitle ? (
        <h2 id={headingId} className="sr-only">
          {title}
        </h2>
      ) : title || description || actions ? (
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h2
                id={headingId}
                className="font-display text-[20px] font-bold leading-snug tracking-[-0.01em] text-app-ink sm:text-[22px]"
              >
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-sm leading-relaxed text-app-ink-muted">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}

      <div className={cn(adminSurface.card, "min-w-0 overflow-hidden", contentClassName)}>
        {children}
        {footer ? (
          <footer className="border-t border-app-line px-4 py-3 sm:px-5">{footer}</footer>
        ) : null}
      </div>
    </section>
  );
}
