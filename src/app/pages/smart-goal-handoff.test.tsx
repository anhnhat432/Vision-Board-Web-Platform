import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { APP_STORAGE_KEYS, getUserData, LIFE_AREAS, saveUserData } from "../utils/storage";
import { SCREEN_GUIDE_SEEN_STORAGE_PREFIX } from "../utils/storage-constants";
import { SMARTGoalSetup } from "./SMARTGoalSetup";

function seedSmartGoalHandoff(focusArea = "Health") {
  const data = getUserData();
  data.onboardingCompleted = true;
  data.currentWheelOfLife = LIFE_AREAS.map((area) => ({
    ...area,
    score: area.name === focusArea ? 4 : area.name === "Education" ? 8 : 6,
  }));
  data.wheelOfLifeHistory = [
    {
      date: "2026-05-09T00:00:00.000Z",
      areas: data.currentWheelOfLife,
    },
  ];
  saveUserData(data);
  localStorage.setItem(APP_STORAGE_KEYS.selectedFocusArea, focusArea);
}

describe("SMARTGoalSetup handoff", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(`${SCREEN_GUIDE_SEEN_STORAGE_PREFIX}smart-goal`, "true");
    seedSmartGoalHandoff();
  });

  it("autosaves draft to localStorage when user types in goal statement", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <MemoryRouter>
        <SMARTGoalSetup />
      </MemoryRouter>,
    );

    // Wait for the Specific step to be ready.
    await screen.findByRole("heading", { name: /Sau 12 tuần, bạn muốn có gì trong tay/i });

    // Type a goal statement into the Specific step textarea
    const goalInput = await screen.findByRole("textbox");
    await user.clear(goalInput);
    await user.type(goalInput, "Chạy bộ 5km mỗi tuần trong 12 tuần tới");

    // Advance past the 600ms debounce
    vi.advanceTimersByTime(700);

    // Verify the draft was autosaved
    await waitFor(() => {
      const saved = localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal);
      expect(saved).toBeTruthy();
      const parsed = JSON.parse(saved!);
      expect(parsed.specific.goal_statement).toBe("Chạy bộ 5km mỗi tuần trong 12 tuần tới");
    });

    vi.useRealTimers();
  });

  it("surfaces the Life Insight decision before the SMART form starts", async () => {
    render(
      <MemoryRouter>
        <SMARTGoalSetup />
      </MemoryRouter>,
    );

    const handoffCard = await screen.findByTestId("smart-goal-handoff-card");
    expect(handoffCard).toHaveTextContent("Mảng: Sức khỏe");
    expect(handoffCard).toHaveTextContent("Số buổi vận động mỗi tuần");
    expect(handoffCard).toHaveTextContent("12 tuần");
    expect(await screen.findByRole("heading", { name: /Sau 12 tuần, bạn muốn có gì trong tay/i })).toBeInTheDocument();
    expect(screen.queryByText(/Bu\?c/)).not.toBeInTheDocument();
  });

  it("blocks 'Kiểm tra khả thi' and focuses #smart-target-date when target date mode is chosen with an empty date", async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      APP_STORAGE_KEYS.pendingSmartGoal,
      JSON.stringify({
        focusArea: "Health",
        specific: { goal_statement: "Chạy bộ 5km mỗi tuần để nâng thể lực" },
        measurable: { metric_name: "Số buổi chạy mỗi tuần", baseline_value: "1", target_value: "4" },
        achievable: {
          weekly_time_commitment_hours: "5",
          required_skills: "Khởi động đúng kỹ thuật",
          support_resources: "Lịch chạy 12 tuần",
        },
        relevant: {
          motivation_reason: "Cải thiện sức khỏe và ngủ ngon hơn",
          life_dimension_alignment: "Sức khỏe tốt giúp làm việc bền bỉ hơn",
        },
        timeBound: {
          mode: "date",
          target_date: "",
          target_weeks: "12",
        },
      }),
    );

    render(
      <MemoryRouter>
        <SMARTGoalSetup />
      </MemoryRouter>,
    );

    // Navigate from step 1 -> step 5 (Time-bound)
    await screen.findByRole("heading", { name: /Sau 12 tuần, bạn muốn có gì trong tay/i });
    for (let step = 0; step < 4; step += 1) {
      await user.click(screen.getByRole("button", { name: /^Tiếp:/i }));
    }

    await screen.findByRole("heading", { name: /Khi nào bạn muốn xong/i });

    // Switch to "Theo ngày cụ thể" and leave target date empty
    await user.click(screen.getByLabelText(/Theo ngày cụ thể/i));

    const targetDateInput = document.getElementById("smart-target-date") as HTMLInputElement | null;
    expect(targetDateInput).not.toBeNull();
    expect(targetDateInput?.value).toBe("");

    // Click "Kiểm tra khả thi" in the step action footer with empty target date
    const actionBar = document.querySelector("[data-smart-mobile-action-bar]") as HTMLElement | null;
    expect(actionBar).not.toBeNull();
    const feasibilityBtn = within(actionBar!).getByRole("button", { name: /Kiểm tra khả thi/i });
    await user.click(feasibilityBtn);

    // Must remain on Step 5, show validation error, and focus the date input
    expect(screen.getByRole("heading", { name: /Khi nào bạn muốn xong/i })).toBeInTheDocument();
    expect(screen.queryByText(/Mục tiêu SMART của bạn đã sẵn sàng/i)).not.toBeInTheDocument();
    expect(document.querySelector("[data-smart-step-feedback]")).toHaveTextContent(/Chọn ngày/i);
    await waitFor(() => {
      expect(document.activeElement).toBe(targetDateInput);
    });
  });
});
