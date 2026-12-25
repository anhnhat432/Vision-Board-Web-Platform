import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import type { Goal, TwelveWeekSystem } from "@/app/utils/storage-types";

import { TwelveWeekCommandBar } from "./TwelveWeekCommandBar";

const system: TwelveWeekSystem = {
  goalType: "Project Completion",
  vision12Week: "Ra mắt portfolio",
  lagMetric: { name: "Đơn chất lượng", unit: "đơn", target: "20", currentValue: "4" },
  leadIndicators: [],
  milestones: { week4: "Draft", week8: "Publish", week12: "Apply" },
  successEvidence: "20 đơn chất lượng",
  reviewDay: "Sunday",
  week12Outcome: "Portfolio live",
  startDate: "2026-05-25",
  endDate: "2026-08-16",
  timezone: "Asia/Ho_Chi_Minh",
  weekStartsOn: "Monday",
  status: "active",
  currentWeek: 8,
  totalWeeks: 12,
  weeklyPlans: [],
  taskInstances: [],
  dailyCheckIns: [],
  weeklyReviews: [],
  scoreboard: [],
};

const goal = {
  id: "goal_1",
  category: "Career",
  title: "Ra mắt portfolio mới và nộp 20 đơn ứng tuyển chất lượng",
  description: "",
  deadline: "2026-08-16",
  tasks: [],
  createdAt: "2026-05-25T00:00:00.000Z",
  twelveWeekSystem: system,
} satisfies Goal;

function renderBar(overrides: Partial<ComponentProps<typeof TwelveWeekCommandBar>> = {}) {
  const props: ComponentProps<typeof TwelveWeekCommandBar> = {
    activeGoal: goal,
    system,
    activePlanCode: "FREE",
    currentWeek: 8,
    syncBadgeClassName: "border-app-accent/20 bg-app-accent-soft text-app-accent",
    syncBadgeLabel: "Đã đồng bộ",
    weekCompletion: { completed: 3, total: 5, percent: 60 },
    todayCompletedCount: 1,
    todayRemainingCount: 2,
    reviewDueToday: false,
    onPrimaryAction: vi.fn(),
    onOpenGoals: vi.fn(),
    onExit: vi.fn(),
    onRenameGoal: vi.fn(),
    ...overrides,
  };

  render(<TwelveWeekCommandBar {...props} />);
  return props;
}

describe("TwelveWeekCommandBar", () => {
  it("owns the page heading and exposes week subtitle", () => {
    renderBar();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ra mắt portfolio");
    expect(screen.getByText(/Tuần 8 trên 12/)).toBeInTheDocument();
  });

  it("keeps goal switcher and rename action reachable", () => {
    renderBar({
      goalSwitcher: <button type="button">Đổi mục tiêu</button>,
    });

    const bar = screen.getByTestId("twelve-week-command-bar");
    expect(within(bar).getByRole("button", { name: "Đổi mục tiêu" })).toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "Đổi tên mục tiêu" })).toBeInTheDocument();
  });

  it("uses a clean flat header instead of the retired gradient hero", () => {
    renderBar();

    const bar = screen.getByTestId("twelve-week-command-bar");
    expect(bar).toHaveClass("flex", "flex-col", "sm:flex-row");
    expect(bar).not.toHaveClass("bg-gradient-to-br", "text-white");
  });
});
