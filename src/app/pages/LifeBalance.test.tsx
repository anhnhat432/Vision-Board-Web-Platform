import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import { APP_STORAGE_KEYS, getUserData, LIFE_AREAS, saveUserData } from "../utils/storage";
import { LifeBalance } from "./LifeBalance";

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
}

function renderLifeBalance(initialEntry = "/life-balance") {
  const router = createMemoryRouter(
    [
      {
        path: "/life-balance",
        element: <LifeBalance />,
      },
      {
        path: "/onboarding",
        element: <div data-testid="onboarding-page">Onboarding page</div>,
      },
      {
        path: "/smart-goal-setup",
        element: <div data-testid="smart-goal-setup-page">SMART Goal setup</div>,
      },
    ],
    { initialEntries: [initialEntry] },
  );

  return {
    router,
    ui: render(<RouterProvider router={router} />),
  };
}

function seedZeroScoreWheel() {
  const data = getUserData();
  data.onboardingCompleted = false;
  data.currentWheelOfLife = LIFE_AREAS.map((area) => ({ ...area, score: 0 }));
  data.wheelOfLifeHistory = [];
  saveUserData(data);
}

function seedCompletedZeroScoreWheel() {
  const data = getUserData();
  data.onboardingCompleted = true;
  data.currentWheelOfLife = LIFE_AREAS.map((area) => ({ ...area, score: 0 }));
  data.wheelOfLifeHistory = [
    {
      date: "2026-04-27T00:00:00.000Z",
      areas: data.currentWheelOfLife,
    },
  ];
  saveUserData(data);
}

function seedRealLifeBalance() {
  const scores = [7, 5, 6, 8, 4, 7, 6, 5];
  const data = getUserData();
  data.onboardingCompleted = true;
  data.currentWheelOfLife = LIFE_AREAS.map((area, index) => ({ ...area, score: scores[index] ?? 5 }));
  data.wheelOfLifeHistory = [
    {
      date: "2026-04-27T00:00:00.000Z",
      areas: data.currentWheelOfLife,
    },
  ];
  saveUserData(data);
}

describe("LifeBalance", () => {
  beforeEach(() => {
    localStorage.clear();
    setViewportWidth(1024);
  });

  it("treats the default zero-score wheel as missing Life Balance data", async () => {
    const user = userEvent.setup();
    seedZeroScoreWheel();
    const { router } = renderLifeBalance();

    expect(await screen.findByRole("heading", { name: "Bạn chưa chấm điểm lần nào" })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /Bắt đầu chấm điểm/i }));

    expect(router.state.location.pathname).toBe("/onboarding");
  });

  it("renders completed zero-score Life Balance data without redirecting", async () => {
    seedCompletedZeroScoreWheel();
    const { router } = renderLifeBalance();

    expect(await screen.findByRole("heading", { level: 1, name: "Cân bằng cuộc sống" })).toBeInTheDocument();
    expect(screen.queryByTestId("onboarding-page")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/life-balance");
  });

  it("renders average score and highlights the weakest area", async () => {
    seedRealLifeBalance();
    renderLifeBalance();

    expect(await screen.findByText(/Trung bình 6,0/i)).toBeInTheDocument();
    expect(screen.getByText(/Mối quan hệ đang thấp nhất, 4 trên 10/i)).toBeInTheDocument();
  });

  it("renders touch-friendly tabs on mobile", async () => {
    setViewportWidth(375);
    seedRealLifeBalance();
    renderLifeBalance();

    expect(await screen.findByRole("tab", { name: "Hiện tại" })).toHaveClass("min-h-11");
    expect(screen.getByRole("tab", { name: "Trọng tâm" })).toHaveClass("min-h-11");
    expect(screen.getByRole("tab", { name: "Lịch sử" })).toHaveClass("min-h-11");
  });

  it("auto-saves after editing a score", async () => {
    seedRealLifeBalance();
    renderLifeBalance();

    fireEvent.click(await screen.findByRole("button", { name: /Check-in nhanh/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Tăng Sự nghiệp/i }));

    await waitFor(() => {
      expect(getUserData().currentWheelOfLife[0]?.score).toBe(8);
    });
  });

  it("opens the merged focus tab from the onboarding handoff and saves the chosen focus area", async () => {
    seedRealLifeBalance();
    const { router } = renderLifeBalance("/life-balance?tab=focus");

    const continueButton = await screen.findByRole("button", { name: /Tạo mục tiêu SMART/i });
    const careerButton = screen.getByRole("button", { name: /Sự nghiệp/i });
    expect(careerButton).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(careerButton);
    expect(careerButton).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(continueButton);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/smart-goal-setup");
    });
    expect(localStorage.getItem(APP_STORAGE_KEYS.selectedFocusArea)).toBe("Career");
  });
});
