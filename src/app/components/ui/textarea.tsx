import * as React from "react";

import { cn } from "./utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        data-slot="textarea"
        className={cn(
          "border border-app-line-strong shadow-app-sm placeholder:text-app-ink-muted text-app-ink flex min-h-[108px] max-h-60 w-full resize-y rounded-[var(--app-radius-input)] bg-app-surface px-3.5 py-2.5 text-[15px] leading-6 font-normal transition-[color,box-shadow,border-color] duration-[var(--duration-fast)] ease-[var(--ease-standard)] outline-none",
          "disabled:cursor-not-allowed disabled:bg-app-bg-subtle disabled:text-app-ink-disabled disabled:opacity-100",
          "hover:border-app-accent/50",
          "focus-visible:border-app-accent focus-visible:ring-3 focus-visible:ring-app-accent/20",
          "aria-invalid:border-2 aria-invalid:border-app-status-error aria-invalid:ring-3 aria-invalid:ring-app-status-error/20",
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
