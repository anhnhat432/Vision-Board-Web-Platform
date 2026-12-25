import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "./utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-[6px] border px-[9px] py-[2px] text-[13px] font-semibold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1.5 tracking-normal leading-5 [&>svg]:pointer-events-none focus-visible:ring-2 focus-visible:ring-app-accent/40 focus-visible:outline-none transition-colors duration-150 overflow-hidden",
  {
    variants: {
      variant: {
        default: "border-transparent bg-app-accent text-[var(--app-ink-on-accent)]",
        brand: "border-transparent bg-app-accent text-[var(--app-ink-on-accent)]",
        secondary: "border-transparent bg-app-accent-soft text-app-accent",
        neutral: "border-app-line bg-app-bg-subtle text-app-ink-muted",
        destructive:
          "border-transparent bg-[var(--app-status-error-soft)] text-app-status-error",
        danger:
          "border-transparent bg-[var(--app-status-error-soft)] text-app-status-error",
        success: "border-transparent bg-app-accent-soft text-app-accent",
        warning: "border-transparent bg-[var(--app-status-warning-soft)] text-app-status-warning",
        info: "border-transparent bg-[var(--app-status-info-soft)] text-app-status-info",
        outline: "border-app-line bg-app-surface text-app-ink-soft",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const Badge = React.forwardRef<
  HTMLSpanElement,
  React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }
>(({ className, variant, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "span";

  return <Comp ref={ref} data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
});
Badge.displayName = "Badge";

export { Badge, badgeVariants };
