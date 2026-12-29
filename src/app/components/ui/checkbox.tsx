"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { CheckIcon } from "lucide-react";
import * as React from "react";

import { cn } from "./utils";

type CheckboxProps = React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
  controlClassName?: string;
};

const Checkbox = React.forwardRef<React.ComponentRef<typeof CheckboxPrimitive.Root>, CheckboxProps>(
  ({ className, controlClassName, ...props }, ref) => {
    return (
      <CheckboxPrimitive.Root
        ref={ref}
        data-slot="checkbox"
        className={cn(
          "group/checkbox peer inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-transparent bg-transparent text-app-ink transition-[background-color,box-shadow,transform] duration-[var(--duration-instant)] ease-[var(--ease-standard)] outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-app-surface active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100",
          "aria-invalid:ring-2 aria-invalid:ring-destructive/20",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          data-slot="checkbox-control"
          className={cn(
            "flex size-6 items-center justify-center rounded-[7px] border-2 border-app-ink-muted bg-app-surface text-[var(--app-ink-on-accent)] shadow-app-sm transition-[background-color,border-color,transform] duration-[var(--duration-instant)] ease-[var(--ease-standard)] group-data-[state=checked]/checkbox:border-app-accent group-data-[state=checked]/checkbox:bg-app-accent",
            controlClassName,
          )}
        >
          <CheckboxPrimitive.Indicator
            data-slot="checkbox-indicator"
            className="flex items-center justify-center text-[var(--app-ink-on-accent)] data-[state=checked]:checkmark-pop"
          >
            <CheckIcon className="size-3.5" strokeWidth={3} />
          </CheckboxPrimitive.Indicator>
        </span>
      </CheckboxPrimitive.Root>
    );
  },
);
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
