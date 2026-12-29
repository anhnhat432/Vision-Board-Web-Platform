import { AlertCircle } from "lucide-react";
import * as React from "react";

import { cn } from "./utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        data-slot="input"
        className={cn(
          "file:text-app-ink placeholder:text-app-ink-muted selection:bg-app-accent selection:text-[var(--app-ink-on-accent)] text-app-ink border border-app-line-strong shadow-app-sm flex min-h-[48px] w-full min-w-0 rounded-[var(--app-radius-input)] px-3.5 py-2.5 text-[15px] leading-6 font-normal bg-app-surface transition-[color,box-shadow,border-color] duration-[var(--duration-fast)] ease-[var(--ease-standard)] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium hover:border-app-accent/50",
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-app-bg-subtle disabled:text-app-ink-disabled disabled:opacity-100",
          "focus-visible:border-app-accent focus-visible:ring-3 focus-visible:ring-app-accent/20",
          "aria-invalid:border-2 aria-invalid:border-app-status-error aria-invalid:ring-3 aria-invalid:ring-app-status-error/20",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

function FieldError({ id, message, className }: { id?: string; message?: string | null; className?: string }) {
  if (!message) return null;

  return (
    <p
      id={id}
      role="alert"
      className={cn(
        "mt-1.5 flex items-center gap-1.5 text-[14px] font-medium text-app-status-error",
        className,
      )}
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-app-status-error" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export { FieldError, Input };
