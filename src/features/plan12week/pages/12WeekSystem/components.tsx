import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/app/components/ui/select";
import { Skeleton } from "@/app/components/ui/skeleton";
import type { Goal, RescueTrigger } from "@/app/utils/storage-types";

export function TwelveWeekTabFallback({ title, description }: { title: string; description: string }) {
  return (
    <div
      role="status"
      aria-label={title}
      aria-busy="true"
      className="rounded-card border border-app-line bg-app-surface p-5 shadow-app-sm sm:p-6"
    >
      <div className="space-y-3" aria-hidden="true">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-20 w-full rounded-control" />
        <Skeleton className="h-36 w-full rounded-control" />
      </div>
      <p className="sr-only">{title}</p>
      <p className="sr-only">{description}</p>
    </div>
  );
}
export function TwelveWeekDashboardState({
  kind,
  eyebrow,
  title,
  description,
  children,
}: {
  kind: "loading" | "empty";
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const Icon = kind === "loading" ? Loader2 : Sparkles;

  if (kind === "loading") {
    return (
      <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-app-line bg-app-surface p-8 text-center shadow-app-sm">
        <Loader2 className="mx-auto h-8 w-8 motion-safe:animate-spin text-app-accent" aria-hidden="true" />
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-app-ink-muted">{eyebrow}</p>
        <h1 className="mt-1 font-serif text-xl font-semibold text-app-ink">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-app-ink-soft" role="status">
          {description}
        </p>
        {children}
      </div>
    );
  }

  return (
    <div className="mx-auto mt-8 max-w-3xl rounded-3xl border border-app-line bg-app-surface p-8 md:p-12 text-center shadow-app-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-app-accent-soft text-app-accent">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-app-accent">{eyebrow}</p>
      <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-bold leading-tight text-app-ink tracking-tight">
        {title}
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-app-ink-soft">{description}</p>

      {/* 3 Step Onboarding Visual - Warm soft cards */}
      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3 text-left">
        <div className="rounded-2xl border border-app-line bg-app-bg p-6 transition-colors hover:border-app-accent/40">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-app-accent-soft text-xs font-bold text-app-accent">
            1
          </span>
          <h3 className="mt-4 font-serif text-base font-semibold text-app-ink">Lĩnh vực ưu tiên</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-app-ink-soft">
            Tìm kiếm khía cạnh cuộc sống bạn khao khát được cải thiện lúc này.
          </p>
        </div>

        <div className="rounded-2xl border border-app-line bg-app-bg p-6 transition-colors hover:border-app-accent/40">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-app-accent-soft text-xs font-bold text-app-accent">
            2
          </span>
          <h3 className="mt-4 font-serif text-base font-semibold text-app-ink">Mục tiêu SMART</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-app-ink-soft">
            Định hình ước mơ thành một đích đến rõ ràng, đo lường được.
          </p>
        </div>

        <div className="rounded-2xl border border-app-line bg-app-bg p-6 transition-colors hover:border-app-accent/40">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-app-accent-soft text-xs font-bold text-app-accent">
            3
          </span>
          <h3 className="mt-4 font-serif text-base font-semibold text-app-ink">Kế hoạch 12 tuần</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-app-ink-soft">
            Chia nhỏ hành động và cùng đồng hành qua từng tuần thực thi.
          </p>
        </div>
      </div>

      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">{children}</div>
    </div>
  );
}

export function TwelveWeekDashboardNotice({
  tone,
  title,
  description,
  children,
}: {
  tone: "warning" | "error" | "success";
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const Icon = tone === "success" ? CheckCircle2 : AlertTriangle;
  const toneClass =
    tone === "success"
      ? "border-app-line bg-app-surface"
      : tone === "error"
        ? "border-app-line bg-[var(--app-status-error-soft)]"
        : "border-app-line bg-[var(--app-status-warning-soft)]";
  const iconClass =
    tone === "success" ? "text-app-accent" : tone === "error" ? "text-app-status-error" : "text-app-status-warning";
  const titleClass =
    tone === "warning"
      ? "font-semibold text-app-ink"
      : tone === "error"
        ? "font-semibold text-app-status-error"
        : "font-semibold text-app-ink";
  const role = tone === "success" ? "status" : "alert";

  return (
    <div role={role} className={`rounded-card border p-4 sm:px-5 ${toneClass}`}>
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface">
          <Icon className={`size-5 ${iconClass}`} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className={`text-[15px] leading-snug ${titleClass}`}>{title}</p>
          <p className="text-[14px] leading-normal text-app-ink-muted">{description}</p>
        </div>
        {children ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function TwelveWeekGoalSwitcher({
  allGoals,
  activeGoalId,
  onLoadGoal,
}: {
  allGoals: Goal[];
  activeGoalId: string;
  onLoadGoal: (goalId: string) => void;
}) {
  if (allGoals.length <= 1) return null;

  return (
    <div className="flex">
      <Select value={activeGoalId} onValueChange={onLoadGoal}>
        <SelectTrigger
          className="h-auto w-full max-w-full rounded-[14px] border-app-line bg-app-surface px-4 py-2.5 text-[14px] font-semibold text-app-ink shadow-2xs transition-[background-color,border-color,box-shadow] hover:bg-app-bg/50 focus-visible:border-app-accent focus-visible:ring-2 focus-visible:ring-app-accent/30 sm:w-auto sm:max-w-md"
          aria-label="Chọn mục tiêu 12 tuần"
        >
          <SelectValue placeholder="Chọn mục tiêu" />
        </SelectTrigger>
        <SelectContent className="surface-raised rounded-2xl border border-app-line/60 bg-app-surface p-1.5 shadow-app-md backdrop-blur-none">
          {allGoals.map((goal) => (
            <SelectItem
              key={goal.id}
              value={goal.id}
              className={`cursor-pointer rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                goal.id === activeGoalId
                  ? "bg-app-accent-soft text-app-accent focus:bg-app-accent-soft focus:text-app-accent"
                  : "text-app-ink hover:bg-app-bg focus:bg-app-bg focus:text-app-ink"
              }`}
            >
              {goal.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface TwelveWeekRescueTriggerBannerProps {
  trigger: RescueTrigger | null;
  onTriggerFired: (trigger: RescueTrigger) => void;
  onActionTaken: (trigger: RescueTrigger, action: "upgrade" | "navigate_system") => void;
  onOpenUpgrade: () => void;
  onOpenToday: () => void;
  onDismiss: (kind: RescueTrigger["kind"]) => void;
}

export function TwelveWeekRescueTriggerBanner({
  trigger,
  onTriggerFired,
  onActionTaken,
  onOpenUpgrade,
  onOpenToday,
  onDismiss,
}: TwelveWeekRescueTriggerBannerProps) {
  const firedTriggerKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!trigger) return;

    const triggerKey = `${trigger.kind}:${trigger.headline}`;
    if (firedTriggerKeyRef.current === triggerKey) return;

    firedTriggerKeyRef.current = triggerKey;
    onTriggerFired(trigger);
  }, [onTriggerFired, trigger]);

  if (!trigger) return null;

  const isUpgradeTrigger = trigger.kind === "trial_ending";
  const ctaLabel = isUpgradeTrigger ? "Nâng cấp ngay" : "Xem ngay";

  return (
    <div
      role="alert"
      className="rounded-card border border-app-line bg-[var(--app-status-warning-soft)] p-4 sm:px-5"
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface text-app-status-warning">
            <AlertTriangle className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-[15px] font-semibold leading-snug text-app-ink">
              {trigger.headline}
            </p>
            <p className="text-[14px] leading-normal text-app-ink-muted">{trigger.detail}</p>
          </div>
        </div>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <button
            type="button"
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-[var(--app-radius-control)] bg-app-status-warning px-4 py-2 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-app-status-warning/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-warning/40 dark:text-[var(--app-ink-on-accent)] sm:flex-none"
            onClick={() => {
              const action = isUpgradeTrigger ? "upgrade" : "navigate_system";
              onActionTaken(trigger, action);
              if (isUpgradeTrigger) onOpenUpgrade();
              else onOpenToday();
            }}
          >
            {ctaLabel}
          </button>
          <button
            type="button"
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors duration-150 hover:bg-app-bg-subtle active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:flex-none"
            onClick={() => onDismiss(trigger.kind)}
          >
            Bỏ qua
          </button>
        </div>
      </div>
    </div>
  );
}
