import { ChevronDown, Target } from "lucide-react";
import { useEffect, useState } from "react";

import { Input } from "@/app/components/ui/input";
import { Textarea } from "@/app/components/ui/textarea";
import { cn } from "@/app/components/ui/utils";
import { soundService } from "@/app/services/soundService";
import type { PricingPlanCode } from "@/app/utils/storage";
import type {
  AdaptiveTemplateRecommendation,
  AdaptiveTemplateSupport,
  TwelveWeekTemplateDefinition,
} from "@/app/utils/twelve-week-premium";
import type { PendingSMARTGoal } from "@/lib/smart-goal";
import { GOAL_TYPES } from "../constants";
import { getMilestoneValidationError } from "../helpers";
import type { PendingFeasibilityResult, TwelveWeekSetupDraft } from "../types";

interface OutcomeStepLabProps {
  feasibility: PendingFeasibilityResult;
  draft: TwelveWeekSetupDraft;
  currentPlan: PricingPlanCode;
  smartGoal: PendingSMARTGoal;
  selectedTemplate: TwelveWeekTemplateDefinition | null;
  recommendedTemplate: TwelveWeekTemplateDefinition | null;
  adaptiveTemplateRecommendation?: AdaptiveTemplateRecommendation | null;
  recommendedTemplateSupport?: AdaptiveTemplateSupport | null;
  onChange: <K extends keyof TwelveWeekSetupDraft>(key: K, value: TwelveWeekSetupDraft[K]) => void;
  onTemplateSelect: (template: TwelveWeekTemplateDefinition) => void;
  onTemplatePersonalizationChange?: <K extends "dailyTimeBudget" | "personalConstraint">(
    key: K,
    value: TwelveWeekSetupDraft[K],
  ) => void;
  onPreferredDayToggle?: (dayIndex: number) => void;
}

export function OutcomeStepLab({
  draft,
  onChange,
  smartGoal,
  feasibility,
  currentPlan: _currentPlan,
  selectedTemplate: _selectedTemplate,
  recommendedTemplate: _recommendedTemplate,
  adaptiveTemplateRecommendation: _adaptiveTemplateRecommendation,
  recommendedTemplateSupport: _recommendedTemplateSupport,
  onTemplateSelect: _onTemplateSelect,
  onTemplatePersonalizationChange: _onTemplatePersonalizationChange,
  onPreferredDayToggle: _onPreferredDayToggle,
}: OutcomeStepLabProps) {
  const [hasPlayedSuccess, setHasPlayedSuccess] = useState(false);
  const [showGoalTypes, setShowGoalTypes] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const milestoneError = getMilestoneValidationError({
    week4: draft.week4Milestone,
    week8: draft.week8Milestone,
    week12: draft.week12Outcome,
  });

  const selectedGoalTypeLabel =
    GOAL_TYPES.find((item) => item.value === draft.goalType)?.label ?? (draft.goalType || "Khác");

  useEffect(() => {
    const isComplete = Boolean(draft.week4Milestone.trim() && draft.week8Milestone.trim() && draft.week12Outcome.trim());
    if (isComplete && !hasPlayedSuccess) {
      soundService.success();
      setHasPlayedSuccess(true);
    } else if (!isComplete) {
      setHasPlayedSuccess(false);
    }
  }, [draft.week4Milestone, draft.week8Milestone, draft.week12Outcome, hasPlayedSuccess]);

  return (
    <div className="space-y-5">
      <div className="sr-only">
        <h3>Bạn muốn thấy điều gì sau 12 tuần?</h3>
        <p>Mô tả trạng thái cuối chu kỳ, không phải danh sách việc cần làm mỗi ngày.</p>
      </div>

      {/* Đích đến */}
      <div className="space-y-2">
        <label htmlFor="week-12-outcome" className="block text-[14px] font-semibold text-app-ink">
          Đích đến
        </label>
        <Textarea
          id="week-12-outcome"
          rows={4}
          value={draft.week12Outcome}
          aria-invalid={Boolean(milestoneError)}
          className="min-h-[112px] rounded-[var(--app-radius-control)] border-app-line bg-app-surface px-4 py-3 text-[15px] leading-relaxed text-app-ink"
          onChange={(event) => onChange("week12Outcome", event.target.value)}
          placeholder="Ví dụ: Hoàn thành danh mục dự án với 3 bài mẫu hoàn chỉnh và gửi đi mỗi tuần."
        />
        {milestoneError ? (
          <p role="alert" className="text-[13px] font-medium text-app-status-error">
            {milestoneError}
          </p>
        ) : null}
      </div>

      {/* Đo bằng / Số / Đơn vị */}
      <div className="grid gap-3 sm:grid-cols-[1.5fr_0.75fr_0.85fr]">
        <div className="space-y-1.5">
          <label htmlFor="lag-metric-name" className="block text-[14px] font-semibold text-app-ink">
            Đo bằng
          </label>
          <Input
            id="lag-metric-name"
            value={draft.lagMetricName}
            onChange={(event) => onChange("lagMetricName", event.target.value)}
            placeholder="Ví dụ: Đơn ứng tuyển"
            className="min-h-11 rounded-[var(--app-radius-control)] border-app-line bg-app-surface text-[15px]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="lag-metric-target" className="block text-[14px] font-semibold text-app-ink">
            Số
          </label>
          <Input
            id="lag-metric-target"
            value={draft.lagMetricTarget}
            onChange={(event) => onChange("lagMetricTarget", event.target.value)}
            placeholder="20"
            className="min-h-11 rounded-[var(--app-radius-control)] border-app-line bg-app-surface text-[15px]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="lag-metric-unit" className="block text-[14px] font-semibold text-app-ink">
            Đơn vị
          </label>
          <Input
            id="lag-metric-unit"
            value={draft.lagMetricUnit}
            onChange={(event) => onChange("lagMetricUnit", event.target.value)}
            placeholder="đơn, buổi, bài..."
            className="min-h-11 rounded-[var(--app-radius-control)] border-app-line bg-app-surface text-[15px]"
          />
        </div>
      </div>

      {/* Gợi ý từ mục tiêu + đổi loại mục tiêu (mockup 24 green strip) */}
      <div className="rounded-[var(--app-radius-control)] bg-app-accent-soft px-4 py-3 text-[13px] text-app-ink-soft">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Target className="size-4 shrink-0 text-app-accent" aria-hidden="true" />
          <span>Lấy từ mục tiêu bạn vừa viết ({selectedGoalTypeLabel}).</span>
          {smartGoal ? (
            <button
              type="button"
              onClick={() => onChange("week12Outcome", smartGoal.measurable || smartGoal.specific)}
              className="font-semibold text-app-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
            >
              Dùng gợi ý từ mục tiêu trước
            </button>
          ) : null}
          <span className="text-app-ink-muted">hoặc</span>
          <button
            type="button"
            aria-expanded={showGoalTypes}
            aria-controls="goal-type-options"
            onClick={() => setShowGoalTypes((open) => !open)}
            className="font-semibold text-app-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
          >
            {showGoalTypes ? "ẩn loại mục tiêu" : "đổi loại mục tiêu"}
          </button>
        </div>

        {showGoalTypes ? (
          <div id="goal-type-options" className="mt-3 flex flex-wrap gap-2 border-t border-app-accent/15 pt-3">
            {GOAL_TYPES.map((item) => {
              const active = draft.goalType === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    soundService.click();
                    onChange("goalType", item.value);
                  }}
                  className={cn(
                    "min-h-10 rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                    active
                      ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                      : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/40 hover:text-app-ink",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {feasibility.smartGoalQualityNote ? (
        <p className="rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-3 text-[13px] leading-relaxed text-app-ink-soft">
          {feasibility.smartGoalQualityNote}
        </p>
      ) : null}

      {/* Tùy chỉnh thêm (cột mốc tuần 4, tuần 8 & lý do) */}
      <div className="rounded-card border border-app-line bg-app-surface">
        <button
          type="button"
          aria-expanded={isAdvancedOpen}
          aria-controls="outcome-advanced-options"
          onClick={() => setIsAdvancedOpen((open) => !open)}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded-card"
        >
          <span>Tùy chỉnh thêm (mốc tuần 4, tuần 8 và lý do)</span>
          <ChevronDown
            className={cn("size-4 shrink-0 text-app-ink-muted transition-transform", isAdvancedOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {isAdvancedOpen ? (
          <div id="outcome-advanced-options" className="space-y-4 border-t border-app-line px-4 py-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="milestone-week-4" className="block text-[13px] font-semibold text-app-ink">
                  Mốc tuần 4
                </label>
                <Input
                  id="milestone-week-4"
                  value={draft.week4Milestone}
                  onChange={(event) => onChange("week4Milestone", event.target.value)}
                  placeholder="Ví dụ: Có bản nháp đầu tiên"
                  className="min-h-11 rounded-[var(--app-radius-control)] text-[14px]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="milestone-week-8" className="block text-[13px] font-semibold text-app-ink">
                  Mốc tuần 8
                </label>
                <Input
                  id="milestone-week-8"
                  value={draft.week8Milestone}
                  onChange={(event) => onChange("week8Milestone", event.target.value)}
                  placeholder="Ví dụ: Hoàn thành phần cốt lõi"
                  className="min-h-11 rounded-[var(--app-radius-control)] text-[14px]"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="vision-12-week" className="block text-[13px] font-semibold text-app-ink">
                Vì sao điều này quan trọng với bạn?
              </label>
              <Textarea
                id="vision-12-week"
                rows={2}
                value={draft.vision12Week}
                onChange={(event) => onChange("vision12Week", event.target.value)}
                className="min-h-[72px] rounded-[var(--app-radius-control)] text-[14px] leading-relaxed"
                placeholder="Viết một lý do đủ thật để bạn muốn giữ nhịp."
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
