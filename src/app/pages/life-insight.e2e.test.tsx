import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { renderAppRoute, resetTestStorage, updateUserData } from "../../test/app-flow-helpers";
import { APP_STORAGE_KEYS, LIFE_AREAS } from "../utils/storage";

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const INTEGRATION_TEST_TIMEOUT_MS = 10_000;

async function findLifeInsightPrimaryCta() {
  const buttons = await screen.findAllByRole("button", { name: /Viết mục tiêu/i });
  const [primaryCta] = buttons;
  if (!primaryCta) {
    throw new Error("Missing LifeInsight primary CTA");
  }

  return primaryCta;
}

describe("life insight flow", () => {
  beforeEach(() => {
    resetTestStorage();
  });

  it("shows an actionable empty state when wheel-of-life data is missing", async () => {
    updateUserData((data) => {
      data.currentWheelOfLife = [];
      data.wheelOfLifeHistory = [];
    });

    const { router } = renderAppRoute("/life-insight");
    const user = userEvent.setup();

    await screen.findByRole("heading", { name: "Chấm điểm 8 mảng trước đã" });
    expect(screen.getByRole("button", { name: "Bắt đầu chấm điểm" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Bắt đầu chấm điểm" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/onboarding");
    });
  });

  it("explains the recommended focus area and continues to SMART Goal setup", async () => {
    updateUserData((data) => {
      data.onboardingCompleted = true;
      data.currentWheelOfLife = LIFE_AREAS.map((area) => ({
        ...area,
        score: area.name === "Health" ? 4 : area.name === "Education" ? 8 : 6,
      }));
      data.wheelOfLifeHistory = [
        {
          date: "2026-04-27T00:00:00.000Z",
          areas: data.currentWheelOfLife,
        },
      ];
    });

    const { router } = renderAppRoute("/life-insight");
    const user = userEvent.setup();

    expect(await screen.findByRole("heading", { name: "Chọn một mảng cho 12 tuần tới" })).toBeInTheDocument();
    expect(screen.getByText(/Sức khỏe đang thấp nhất\./i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sức khỏe.*4 trên 10/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Điểm hiện tại là 4 trên 10/i)).toBeInTheDocument();

    const primaryCta = await findLifeInsightPrimaryCta();
    expect(primaryCta).toHaveTextContent("Viết mục tiêu Sức khỏe");
    await user.click(primaryCta);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/smart-goal-setup");
    });
    expect(localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea)).toBe("Health");
  });

  it(
    "warns before clearing a saved SMART goal draft when the focus area changes",
    async () => {
      updateUserData((data) => {
        data.onboardingCompleted = true;
        data.currentWheelOfLife = LIFE_AREAS.map((area) => ({
          ...area,
          score: area.name === "Health" ? 4 : area.name === "Education" ? 8 : 6,
        }));
        data.wheelOfLifeHistory = [
          {
            date: "2026-04-27T00:00:00.000Z",
            areas: data.currentWheelOfLife,
          },
        ];
      });
      localStorage.setItem(APP_STORAGE_KEYS.selectedFocusArea, "Career");
      localStorage.setItem(
        APP_STORAGE_KEYS.pendingSmartGoal,
        JSON.stringify({
          focusArea: "Career",
          specific: {
            goal_statement: "Hoàn thành draft mục tiêu sự nghiệp trước khi đổi mảng đời.",
          },
        }),
      );

      const { router } = renderAppRoute("/life-insight");
      const user = userEvent.setup();

      const primaryCta = await findLifeInsightPrimaryCta();

      await user.click(primaryCta);
      expect(await screen.findByText("Bạn có bản nháp mục tiêu chưa lưu")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Huỷ" }));
      await waitFor(() => {
        expect(screen.queryByText("Bạn có bản nháp mục tiêu chưa lưu")).not.toBeInTheDocument();
      });
      expect(router.state.location.pathname).toBe("/life-insight");
      expect(localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal)).not.toBeNull();
      expect(localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea)).toBe("Career");

      await user.click(primaryCta);
      await user.click(await screen.findByRole("button", { name: "Giữ bản nháp" }));
      await waitFor(() => {
        expect(screen.queryByText("Bạn có bản nháp mục tiêu chưa lưu")).not.toBeInTheDocument();
      });
      expect(router.state.location.pathname).toBe("/life-insight");
      expect(localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal)).not.toBeNull();
      expect(localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea)).toBe("Career");

      await user.click(primaryCta);
      await user.click(await screen.findByRole("button", { name: "Xoá bản nháp và đổi mảng" }));

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/smart-goal-setup");
      });
      expect(localStorage.getItem(APP_STORAGE_KEYS.pendingSmartGoal)).toBeNull();
      expect(localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea)).toBe("Health");
    },
    INTEGRATION_TEST_TIMEOUT_MS,
  );
});
