import { ChevronDown, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { TwelveWeekPath } from "@/app/components/shared/TwelveWeekVisuals";
import { formatDateInputValue, formatDisplayDate } from "@/app/utils/storage-date-utils";
import { getArchetypeForIntent, getUserIntentId, hasActionableArchetypeHint } from "@/app/utils/user-intent";
import { buildLeadIndicatorSchedules } from "@/features/plan12week/pages/12WeekSetup/helpers";
import type { PendingFeasibilityResult, TwelveWeekSetupDraft } from "@/features/plan12week/pages/12WeekSetup/types";
import type { GoalArchetype, PendingSMARTGoal } from "@/lib/smart-goal";
import { isLowFeasibility } from "../logic/generatePlan";
import { getArchetypeFirstAction, getArchetypePlanFullDefaults } from "../logic/planArchetypeDefaults";
import { PlanPreviewLab } from "./PlanPreviewLab";

const REVIEW_DAY_LABELS: Record<string, string> = {
  Monday: "Thứ Hai",
  Tuesday: "Thứ Ba",
  Wednesday: "Thứ Tư",
  Thursday: "Thứ Năm",
  Friday: "Thứ Sáu",
  Saturday: "Thứ Bảy",
  Sunday: "Chủ nhật",
};

const DAY_NAMES = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];

function formatScheduleSummary(days: number[]): string {
  if (days.length === 0) return "Linh hoạt trong tuần";
  const sorted = [...days].sort((a, b) => a - b);
  const isContiguous =
    sorted.length >= 3 && sorted.every((day, idx) => idx === 0 || day === sorted[idx - 1] + 1);
  if (isContiguous) {
    return `${DAY_NAMES[sorted[0]]} đến ${DAY_NAMES[sorted[sorted.length - 1]]}`;
  }
  return sorted.map((d) => DAY_NAMES[d] ?? "").filter(Boolean).join(", ");
}

interface PlanPreviewStepLabProps {
  draft: TwelveWeekSetupDraft;
  smartGoal: PendingSMARTGoal;
  feasibility: PendingFeasibilityResult;
  focusArea: string;
  selectedTemplate: { id: string; name: string } | null;
  cycleStartDate?: string;
  cycleEndDate?: string;
  onEditWeekOne?: () => void;
}

export function PlanPreviewStepLab({
  draft,
  smartGoal: _smartGoal,
  feasibility: _feasibility,
  focusArea: _focusArea,
  selectedTemplate: _selectedTemplate,
  cycleStartDate,
  cycleEndDate,
  onEditWeekOne,
}: PlanPreviewStepLabProps) {
  const [showFullRoadmap, setShowFullRoadmap] = useState(false);
  const archetype = useMemo((): GoalArchetype | null => {
    const intent = getUserIntentId();
    if (!intent || !hasActionableArchetypeHint(intent)) return null;
    return getArchetypeForIntent(intent);
  }, []);

  const scheduledIndicators = useMemo(
    () =>
      buildLeadIndicatorSchedules(
        draft.leadIndicators.filter((ind) => ind.name.trim().length > 0),
        {
          tacticLoadPreference: draft.tacticLoadPreference,
          dailyTimeBudget: draft.dailyTimeBudget,
          preferredDays: draft.preferredDays,
        },
      ),
    [draft.leadIndicators, draft.tacticLoadPreference, draft.dailyTimeBudget, draft.preferredDays],
  );

  const previewPlan = useMemo(() => {
    const lowFeasibility = isLowFeasibility({
      planLoad: draft.tacticLoadPreference,
      weeklyCapacity: "medium",
      bottleneckAxis: _feasibility?.bottleneck?.axis,
    });

    const defaults = archetype ? getArchetypePlanFullDefaults(archetype) : null;
    const firstAction = archetype ? getArchetypeFirstAction(archetype, { lowFeasibility }) : null;

    const leadMetrics = draft.leadIndicators
      .filter((indicator) => indicator.name.trim() !== "")
      .map((indicator) => ({
        name: indicator.name,
        weeklyTarget: parseInt(indicator.target, 10) || 1,
      }));

    const weekStart = new Date();
    weekStart.setHours(0, 0, 0, 0);

    const weekOneTasks: Array<{ id: string; title: string; scheduledDate: string; isCore: boolean }> = [];
    scheduledIndicators.forEach((indicator) => {
      indicator.schedule.forEach((dayOffset, taskIndex) => {
        const taskDate = new Date(weekStart);
        taskDate.setDate(weekStart.getDate() + dayOffset);
        const title = `${indicator.name} #${taskIndex + 1}`;
        weekOneTasks.push({
          id: `task_${indicator.id}_${dayOffset}_${taskIndex}`,
          title,
          scheduledDate: formatDateInputValue(taskDate),
          isCore: indicator.type === "core",
        });
      });
    });

    weekOneTasks.sort((a, b) => {
      if (a.isCore && !b.isCore) return -1;
      if (!a.isCore && b.isCore) return 1;
      return a.scheduledDate.localeCompare(b.scheduledDate);
    });

    const weeks = Array.from({ length: 12 }, (_, i) => {
      const weekNumber = i + 1;
      let focus = "";
      let expectedOutput = "";

      if (weekNumber === 1) {
        focus = defaults?.weekOneFocus || "Giữ nhịp vừa sức và hoàn thành việc đầu tiên.";
        expectedOutput = defaults
          ? `${defaults.weekOneExpectedOutput}\n\nViệc đầu tiên: ${firstAction}`
          : draft.week12Outcome;
      } else if (weekNumber === 4) {
        expectedOutput = defaults?.milestoneTemplates.week4 || draft.week4Milestone;
      } else if (weekNumber === 8) {
        expectedOutput = defaults?.milestoneTemplates.week8 || draft.week8Milestone;
      } else if (weekNumber === 12) {
        expectedOutput = defaults?.milestoneTemplates.week12 || draft.week12Outcome;
      }

      return {
        weekNumber,
        focus,
        expectedOutput,
        leadMetrics,
        tasks: weekNumber === 1 ? weekOneTasks : [],
      };
    });

    return {
      vision: draft.vision12Week,
      weeks,
    };
  }, [
    draft.vision12Week,
    draft.week4Milestone,
    draft.week8Milestone,
    draft.week12Outcome,
    draft.leadIndicators,
    draft.tacticLoadPreference,
    scheduledIndicators,
    archetype,
    _feasibility,
  ]);

  const startLabel = formatDisplayDate(cycleStartDate || draft.startDate);
  const endLabel = cycleEndDate ? formatDisplayDate(cycleEndDate) : "";
  const reviewDayLabel = REVIEW_DAY_LABELS[draft.reviewDay] ?? "Chủ nhật";

  return (
    <div className="space-y-5">
      {/* Dark green hero card matching mockup 27 */}
      <section className="space-y-4 rounded-card bg-[var(--app-band)] p-5 text-[#F5F8F6] sm:p-6">
        <p className="break-words font-serif text-[20px] font-bold leading-snug text-[#FFFFFF] sm:text-[22px]">
          “{draft.week12Outcome || "Bạn sẽ tạo nên một kết quả đáng tự hào."}”
        </p>

        <TwelveWeekPath currentWeek={1} message="Tuần đầu của bạn đã có nhịp." />

        <div className="space-y-1 text-[13px] text-white/80">
          <p>
            {startLabel}
            {endLabel ? ` đến ${endLabel}` : ""}, nhìn lại mỗi {reviewDayLabel}
          </p>
          <p className="text-white/75">
            Sau khi kích hoạt, bạn sẽ vào màn Hôm nay để bắt đầu việc đầu tiên.
          </p>
        </div>
      </section>

      {/* Tuần 1 grouped list matching mockup 27 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif text-[18px] font-bold text-app-ink">Tuần 1</h3>
          {onEditWeekOne ? (
            <button
              type="button"
              onClick={onEditWeekOne}
              className="text-[14px] font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
            >
              Sửa
            </button>
          ) : null}
        </div>

        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          {scheduledIndicators.length > 0 ? (
            scheduledIndicators.map((tactic) => (
              <div key={tactic.id} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-start gap-3">
                  <RefreshCw className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="break-words text-[15px] font-semibold text-app-ink">{tactic.name}</p>
                    <p className="mt-0.5 text-[13px] text-app-ink-muted">
                      {formatScheduleSummary(tactic.schedule)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[14px] font-medium text-app-ink-muted">
                  {tactic.target} {tactic.unit || "buổi"}
                </span>
              </div>
            ))
          ) : (
            <p className="px-4 py-4 text-[14px] text-app-ink-muted">
              Các hành động lặp lại của bạn sẽ xuất hiện ở đây.
            </p>
          )}
        </div>
      </section>

      {/* Expandable full 12-week roadmap */}
      <section className="overflow-hidden rounded-card border border-app-line bg-app-surface">
        <button
          type="button"
          aria-expanded={showFullRoadmap}
          aria-controls="full-plan-roadmap"
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:px-5"
          onClick={() => setShowFullRoadmap((current) => !current)}
        >
          <span>Xem toàn bộ lộ trình 12 tuần</span>
          <ChevronDown
            className={
              showFullRoadmap
                ? "size-4 shrink-0 rotate-180 text-app-ink-muted transition-transform"
                : "size-4 shrink-0 text-app-ink-muted transition-transform"
            }
            aria-hidden="true"
          />
        </button>
        {showFullRoadmap ? (
          <div id="full-plan-roadmap" className="border-t border-app-line px-4 py-4 sm:px-5">
            <PlanPreviewLab draft={draft} previewPlan={previewPlan} />
          </div>
        ) : null}
      </section>
    </div>
  );
}
