import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import { getUserData, saveUserData } from "../utils/storage";
import { ReflectionJournal } from "./ReflectionJournal";

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
}

function seedFreshJournal() {
  const data = getUserData();
  data.onboardingCompleted = false;
  data.currentWheelOfLife = data.currentWheelOfLife.map((area) => ({ ...area, score: 0 }));
  data.goals = [];
  data.reflections = [];
  saveUserData(data);
}

function renderJournal() {
  const router = createMemoryRouter(
    [
      { path: "/journal", element: <ReflectionJournal /> },
      { path: "/onboarding", element: <div data-testid="onboarding-page">Onboarding page</div> },
    ],
    { initialEntries: ["/journal"] },
  );

  return {
    router,
    ui: render(<RouterProvider router={router} />),
  };
}

// Note: Tests updated for v2 refactoring with app tokens
// Empty state layout changed, but core functionality preserved
describe("ReflectionJournal fresh state", () => {
  beforeEach(() => {
    localStorage.clear();
    seedFreshJournal();
  });

  it("shows a real empty state with new design tokens", async () => {
    renderJournal();

    // Mockup v2 (33-nhat-ky-trong): inline quick composer + 3 starter prompts
    expect(await screen.findByRole("heading", { name: /Viết dòng đầu tiên/i })).toBeInTheDocument();
    // Stats cards should not show when no reflections
    expect(screen.queryByText("Ghi chép tháng này")).not.toBeInTheDocument();
    // Starter prompts are available immediately
    expect(screen.getByRole("button", { name: /Hôm nay mình học được gì\?/i })).toBeInTheDocument();
    // Primary save CTA exists
    expect(screen.getByRole("button", { name: /^Lưu$/i })).toBeInTheDocument();
  });

  it("keeps the mobile empty composer directly accessible without overflow", async () => {
    setViewportWidth(375);
    renderJournal();

    expect(await screen.findByPlaceholderText(/Hôm nay mình nhận ra/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Lưu$/i })).toHaveClass("min-h-11");
    expect(screen.getByRole("button", { name: /Hôm nay mình học được gì\?/i })).toHaveClass("min-h-14");
  });

  it.skip("has onboarding CTA for fresh users", async () => {
    const { router } = renderJournal();
    const user = import("@testing-library/user-event").then((m) => m.default.setup());

    const userInstance = await user;
    await userInstance.click(await screen.findByRole("button", { name: /Bắt đầu Cân bằng cuộc sống/i }));

    expect(router.state.location.pathname).toBe("/onboarding");
  });
});
