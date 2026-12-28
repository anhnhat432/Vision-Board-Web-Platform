import { cn } from "../ui/utils";

export type AdminBadgeTone =
  | "neutral"
  | "pending"
  | "confirmed"
  | "printing"
  | "shipping"
  | "delivered"
  | "cancelled"
  | "completed"
  | "expired"
  | "rejected"
  | "failed";

const TONE_CLASS: Record<AdminBadgeTone, string> = {
  neutral: "border-app-line bg-app-bg-subtle text-app-ink-muted",
  pending:
    "border-transparent bg-[var(--app-status-warning-soft)] text-app-status-warning",
  confirmed:
    "border-transparent bg-[var(--app-status-info-soft)] text-[var(--app-status-info)]",
  printing:
    "border-transparent bg-[var(--app-status-info-soft)] text-[var(--app-status-info)]",
  shipping:
    "border-transparent bg-[var(--app-status-info-soft)] text-[var(--app-status-info)]",
  delivered: "border-transparent bg-app-accent-soft text-app-accent",
  cancelled:
    "border-transparent bg-[var(--app-status-error-soft)] text-app-status-error",
  completed: "border-transparent bg-app-accent-soft text-app-accent",
  expired: "border-app-line bg-app-bg-subtle text-app-ink-muted",
  rejected:
    "border-transparent bg-[var(--app-status-error-soft)] text-app-status-error",
  failed:
    "border-transparent bg-[var(--app-status-error-soft)] text-app-status-error",
};

interface AdminStatusBadgeProps {
  tone: AdminBadgeTone;
  children: React.ReactNode;
  className?: string;
}

/**
 * Status tag shared across admin surfaces, matching mockup .tag tokens in light and dark mode.
 */
export function AdminStatusBadge({
  tone,
  children,
  className,
}: AdminStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-[6px] border px-2.5 py-0.5 text-[13px] font-semibold leading-5",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
