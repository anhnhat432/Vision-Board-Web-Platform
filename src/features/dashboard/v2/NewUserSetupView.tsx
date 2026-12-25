import { CalendarDays, Check, ChevronRight, Compass, Eye, Focus, Target } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { TwelveWeekPath } from "@/app/components/shared/TwelveWeekVisuals";
import { Button } from "@/app/components/ui/button";
import { hasScoredLifeBalance } from "@/app/utils/core-flow-guard";
import { APP_STORAGE_KEYS, type UserData } from "@/app/utils/storage";
import { capitalizeVietnameseName } from "@/app/utils/text";
import type { DashboardNextAction } from "../helpers/dashboardSections";
import { DreamToPlanPreview } from "./DreamToPlanPreview";

interface NewUserSetupViewProps {
  userData: UserData;
  displayName: string;
  onContinue: (href: string) => void;
  companion?: ReactNode;
  nextStepGuidance?: DashboardNextAction;
}

interface SetupStep {
  title: string;
  duration: string;
  completed: boolean;
  href: string;
  icon: typeof Compass;
}

function hasLocalDraft(key: string): boolean {
  if (typeof window === "undefined") return false;
  const value = window.localStorage.getItem(key);
  return value !== null && value.trim().length > 0;
}

function buildSetupSteps(userData: UserData): SetupStep[] {
  const hasLifeBalance = hasScoredLifeBalance(userData);
  const hasAnyGoal = userData.goals.length > 0;
  const hasInsight = hasLifeBalance && (hasAnyGoal || hasLocalDraft(APP_STORAGE_KEYS.selectedFocusArea));
  const hasSmartGoal = hasInsight && (hasAnyGoal || hasLocalDraft(APP_STORAGE_KEYS.pendingSmartGoal));
  const canCreatePlan = hasSmartGoal;

  return [
    {
      title: "Chấm 8 mảng cuộc sống",
      duration: "Khoảng 3 phút",
      completed: hasLifeBalance,
      href: "/onboarding",
      icon: Compass,
    },
    {
      title: "Chọn một trọng tâm",
      duration: "1 phút",
      completed: hasInsight,
      href: hasLifeBalance ? "/life-insight" : "/onboarding",
      icon: Focus,
    },
    {
      title: "Viết mục tiêu",
      duration: "5 phút",
      completed: hasSmartGoal,
      href: hasInsight ? "/smart-goal-setup" : "/life-insight",
      icon: Target,
    },
    {
      title: "Xếp kế hoạch 12 tuần",
      duration: "5 phút",
      completed: false,
      href: canCreatePlan ? "/12-week-setup" : "/smart-goal-setup",
      icon: CalendarDays,
    },
  ];
}

export function NewUserSetupView({
  userData,
  displayName,
  onContinue,
  nextStepGuidance,
}: NewUserSetupViewProps) {
  const [showSamplePlan, setShowSamplePlan] = useState(false);
  const steps = buildSetupSteps(userData);
  const nextStepIndex = steps.findIndex((step) => !step.completed);
  const activeStepIndex = nextStepIndex === -1 ? steps.length - 1 : nextStepIndex;
  const nextStep = steps[activeStepIndex];
  const primaryCtaTarget = nextStepGuidance?.ctaTarget ?? nextStep.href;
  const primaryCtaLabel =
    activeStepIndex === 0 ? "Bắt đầu với 8 mảng cuộc sống" : `Tiếp tục: ${nextStep.title}`;

  return (
    <div className="flex w-full flex-col gap-6 lg:gap-7">
      {/* Greeting header */}
      <div>
        <h1 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Chào {capitalizeVietnameseName(displayName)}
        </h1>
      </div>

      {/* Signature 12-week hero band */}
      <section className="flex flex-col gap-5 rounded-[20px] bg-[var(--app-band)] px-[18px] pb-[18px] pt-5 text-white lg:gap-6 lg:px-8 lg:pb-[26px] lg:pt-[30px]">
        <div>
          <h2 className="font-serif text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-white lg:text-[30px]">
            12 tuần của bạn bắt đầu từ đây
          </h2>
          <p className="mt-1.5 max-w-[620px] text-[15px] text-[#C4DACB] lg:text-[16px]">
            Trả lời vài câu hỏi ngắn, khoảng 15 phút. Bạn có thể dừng và quay lại bất cứ lúc nào.
          </p>
        </div>

        <TwelveWeekPath currentWeek={1} message="Chào bạn, mình là Mầm. Mình sẽ đi cùng bạn 12 tuần này." />

        <div>
          <Button
            type="button"
            variant="lime"
            size="lg"
            onClick={() => onContinue(primaryCtaTarget)}
            className="w-full sm:w-auto"
          >
            {primaryCtaLabel}
          </Button>
        </div>
      </section>

      {/* 4 setup steps list */}
      <section
        data-testid="fresh-workspace-empty-state"
        aria-labelledby="dashboard-new-user-title"
        className="flex flex-col gap-3.5"
      >
        <div className="flex items-end justify-between gap-4">
          <h2
            id="dashboard-new-user-title"
            className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]"
          >
            Bốn bước để có kế hoạch
          </h2>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("visionboard:open-guide"))}
            className="text-[14px] font-semibold text-app-accent hover:underline"
          >
            Mở cẩm nang
          </button>
        </div>

        <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isCurrent = index === activeStepIndex && !step.completed;
            const isLocked = index > activeStepIndex && !step.completed;

            return (
              <button
                key={step.title}
                type="button"
                onClick={() => onContinue(step.href)}
                className={`flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors lg:px-5 lg:py-[15px] ${
                  isCurrent
                    ? "bg-app-accent-soft hover:bg-app-accent-soft/85"
                    : "hover:bg-app-bg-subtle"
                }`}
              >
                <span
                  className={`shrink-0 ${
                    step.completed
                      ? "text-app-accent"
                      : isCurrent
                        ? "text-app-accent"
                        : "text-app-ink-muted"
                  }`}
                  aria-hidden="true"
                >
                  {step.completed ? <Check className="size-6" strokeWidth={2.2} /> : <Icon className="size-6" strokeWidth={1.8} />}
                </span>

                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[16px] font-semibold ${
                      step.completed
                        ? "text-app-ink-muted line-through"
                        : isLocked
                          ? "text-app-ink-muted"
                          : "text-app-ink"
                    }`}
                  >
                    {step.title}
                  </div>
                  <div className="mt-0.5 text-[14px] text-app-ink-muted">{step.duration}</div>
                </div>

                {isCurrent ? <ChevronRight className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sample plan preview note */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] bg-app-accent-soft px-4 py-3.5 text-[15px] text-app-ink">
          <Eye className="size-5 shrink-0 text-app-accent" strokeWidth={1.8} aria-hidden="true" />
          <p className="min-w-[200px] flex-1 leading-[1.45]">
            Muốn xem trước? Mở một kế hoạch mẫu đang chạy ở tuần 4.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowSamplePlan((open) => !open)}
          >
            {showSamplePlan ? "Ẩn mẫu" : "Xem mẫu"}
          </Button>
        </div>

        {showSamplePlan ? (
          <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface p-5">
            <DreamToPlanPreview />
          </div>
        ) : null}
      </div>
    </div>
  );
}
