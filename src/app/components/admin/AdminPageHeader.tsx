import type { ReactNode } from "react";

import { cn } from "../ui/utils";

interface AdminPageHeaderProps {
  title: string;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/**
 * Standard page header used at the top of each admin screen, matching mockup .phr.
 */
export function AdminPageHeader({
  title,
  description,
  meta,
  actions,
  className,
}: AdminPageHeaderProps) {
  return (
    <header className={cn("space-y-2", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[29px] font-bold leading-[var(--text-4xl--line-height)] tracking-[-0.02em] text-app-ink sm:text-[38px]">
            {title}
          </h1>
          {description ? (
            <div className="mt-2 max-w-[620px] text-[15px] leading-relaxed text-app-ink-muted sm:text-base">
              {description}
            </div>
          ) : null}
          {meta ? <div className="mt-1.5 text-sm font-medium text-app-ink-soft">{meta}</div> : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
        ) : null}
      </div>
    </header>
  );
}
