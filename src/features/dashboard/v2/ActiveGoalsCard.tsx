import { Briefcase, GraduationCap, HeartPulse, Home, Sparkles, Target, Users, Wallet } from "lucide-react";
import { Link } from "react-router";

import { Badge } from "@/app/components/ui/badge";
import {
  calculateGoalProgress,
  type Goal,
  getTwelveWeekCurrentWeek,
  getTwelveWeekWeekCompletion,
} from "@/app/utils/storage";

interface ActiveGoalsCardProps {
  goals: Goal[];
  maxGoals?: number;
  onSelectGoal: (goal: Goal) => void;
  onAddGoal: () => void;
}

function getCategoryIcon(category?: string | null) {
  switch (category) {
    case "Health":
      return HeartPulse;
    case "Finance":
      return Wallet;
    case "Career":
      return Briefcase;
    case "Education":
      return GraduationCap;
    case "Relationships":
      return Users;
    case "Family":
      return Home;
    case "Personal Growth":
      return Sparkles;
    default:
      return Target;
  }
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getGoalProgressPercent(goal: Goal): number {
  const system = goal.twelveWeekSystem;
  if (!system) return calculateGoalProgress(goal);

  const currentWeek = getTwelveWeekCurrentWeek(system);
  return getTwelveWeekWeekCompletion(system, currentWeek).percent;
}

export function ActiveGoalsCard({ goals, maxGoals = 4, onSelectGoal }: ActiveGoalsCardProps) {
  const visibleGoals = goals.slice(0, maxGoals);

  return (
    <section className="flex flex-col gap-3.5" aria-labelledby="dashboard-active-goals-title">
      <div className="flex items-end justify-between gap-4">
        <h2
          id="dashboard-active-goals-title"
          className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]"
        >
          Mục tiêu khác
        </h2>
        <Link to="/goals" className="text-[15px] font-semibold text-app-accent hover:underline">
          Tất cả mục tiêu
        </Link>
      </div>

      {visibleGoals.length > 0 ? (
        <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
          {visibleGoals.map((goal) => {
            const progress = clampPercent(getGoalProgressPercent(goal));
            const isCompleted = progress >= 100 || (goal.tasks.length > 0 && goal.tasks.every((t) => t.completed));
            const completedTasks = goal.tasks.filter((t) => t.completed).length;
            const GoalIcon = getCategoryIcon(goal.focusArea ?? goal.category);

            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => onSelectGoal(goal)}
                className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle lg:px-5 lg:py-[15px]"
              >
                <span className="shrink-0 text-app-accent" aria-hidden="true">
                  <GoalIcon className="size-[22px]" strokeWidth={1.8} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="break-words text-[16px] font-semibold leading-snug text-app-ink">{goal.title}</div>
                  {isCompleted && goal.tasks.length > 0 ? (
                    <div className="mt-0.5 text-[14px] text-app-ink-muted">
                      Xong {completedTasks} trên {goal.tasks.length} việc
                    </div>
                  ) : (
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-[4px] bg-app-line" aria-hidden="true">
                      <div className="h-full rounded-[4px] bg-app-accent" style={{ width: `${progress}%` }} />
                    </div>
                  )}
                </div>

                <div className="shrink-0 text-[15px] text-app-ink-muted">
                  {isCompleted ? <Badge variant="success">Xong</Badge> : <span className="tabular-nums">{progress}%</span>}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[16px] border border-app-line bg-app-surface p-5 text-[15px] text-app-ink-muted">
          Chưa có mục tiêu nào khác.
        </div>
      )}
    </section>
  );
}
