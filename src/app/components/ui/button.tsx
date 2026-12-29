import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { type ComponentProps, forwardRef } from "react";

import { cn } from "./utils";

const buttonVariants = cva(
  cn(
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--r-control)] text-[15px] font-semibold tracking-normal after:absolute after:top-1/2 after:left-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:h-11 after:w-full after:min-w-[44px] sm:after:hidden",
    "shrink-0 [&_svg]:shrink-0 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
    "transition-[transform,box-shadow,background-color,color,border-color,text-decoration-color] duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
    "active:duration-[var(--duration-instant)]",
    "outline-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-bg)]",
    "disabled:pointer-events-none disabled:opacity-50",
    "motion-reduce:transition-none motion-reduce:transform-none motion-reduce:active:scale-100",
  ),
  {
    variants: {
      variant: {
        default: cn(
          "border border-transparent bg-app-accent text-[var(--app-ink-on-accent)] shadow-app-sm",
          "hover:bg-app-accent-hover hover:shadow-app-md",
          "active:scale-[0.97]",
          "focus-visible:ring-app-accent/40",
        ),
        lime: cn(
          "border border-transparent bg-[var(--app-highlight)] text-app-ink dark:text-[var(--app-ink-on-accent)] shadow-app-sm",
          "hover:brightness-95",
          "active:scale-[0.97]",
          "focus-visible:ring-app-accent/40",
        ),
        destructive: cn(
          "border border-transparent bg-[var(--btn-danger-bg)] text-white shadow-app-sm",
          "hover:bg-[var(--btn-danger-bg-hover)]",
          "active:scale-[0.97]",
          "focus-visible:ring-destructive/40",
        ),
        outline: cn(
          "border border-app-line bg-app-surface text-app-ink shadow-app-sm",
          "hover:border-app-line-strong hover:bg-app-bg-subtle",
          "active:scale-[0.97]",
          "focus-visible:ring-app-accent/40",
        ),
        secondary: cn(
          "border border-transparent bg-app-accent-soft text-app-accent",
          "hover:bg-app-accent-soft/80",
          "active:scale-[0.97]",
          "focus-visible:ring-app-accent/40",
        ),
        ghost: cn(
          "bg-transparent text-app-accent",
          "hover:bg-app-accent-soft/60",
          "active:scale-[0.97]",
          "focus-visible:ring-app-accent/40",
        ),
        link: cn(
          "px-0 text-app-accent underline-offset-4",
          "hover:underline hover:decoration-app-accent/60 hover:decoration-1",
          "active:text-app-accent/80",
          "focus-visible:ring-app-accent/40",
        ),
      },
      size: {
        default: "h-11 px-5 py-2 has-[>svg]:px-4",
        sm: "h-10 gap-1.5 rounded-[10px] px-3.5 text-[14px] has-[>svg]:px-3",
        lg: "h-12 px-5 text-[16px] has-[>svg]:px-5",
        icon: "size-11 sm:size-10 active:scale-[0.96]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
  };

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, loading = false, disabled, children, ...props },
  ref,
) {
  const classes = cn(buttonVariants({ variant, size, className }));

  if (asChild) {
    return (
      <Slot ref={ref} data-slot="button" className={classes} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      ref={ref}
      data-slot="button"
      data-loading={loading || undefined}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...props}
    >
      {loading ? (
        <>
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <Loader2 className="size-4 animate-spin" />
          </span>
          <span className="opacity-60">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
});

export { Button, buttonVariants };
