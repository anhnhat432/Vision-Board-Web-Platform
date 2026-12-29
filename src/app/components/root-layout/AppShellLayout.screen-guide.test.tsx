import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AutoCloudSyncState } from "@/features/plan12week/hooks/useAutoCloudSync";
import { ReflectionJournal } from "../../pages/ReflectionJournal";
import { SettingsPage } from "../../pages/SettingsPage";
import { VisionBoardGallery } from "../../pages/VisionBoardGallery";
import { resetUserDataCache, saveUserData } from "../../utils/storage";
import {
  CURRENT_STORAGE_VERSION,
  DEFAULT_APP_PREFERENCES,
  MOTIVATIONAL_QUOTES,
  SCREEN_GUIDE_SEEN_STORAGE_PREFIX,
} from "../../utils/storage-constants";
import { createEmptyUserData } from "../../utils/storage-demo-data";
import { SCREEN_GUIDES } from "../screen-guides";
import { RootLayout } from "./AppShellLayout";

const authContextMock = vi.hoisted(() => ({
  useAuthContext: vi.fn(),
}));

const autoCloudSyncMock = vi.hoisted(() => ({
  useAutoCloudSync: vi.fn<() => AutoCloudSyncState>(() => ({
    loading: false,
    lastResult: null,
    lastSyncedAt: null,
    pendingCount: 0,
    online: true,
    conflictPending: false,
    syncing: false,
    firstLoginRestoreSummary: null,
    triggerSyncNow: vi.fn(),
    triggerDrainOnly: vi.fn(),
    resolveConflictKeepLocal: vi.fn(),
    resolveConflictUseCloud: vi.fn(),
    clearFirstLoginRestoreSummary: vi.fn(),
  })),
}));

vi.mock("@/lib/auth/AuthContext", () => ({
  useAuthContext: authContextMock.useAuthContext,
}));

vi.mock("@/features/plan12week/hooks/useAutoCloudSync", () => ({
  useAutoCloudSync: autoCloudSyncMock.useAutoCloudSync,
}));

vi.mock("../../hooks/useBackendPlanHydration", () => ({
  BACKEND_PLAN_HYDRATION_EVENT_NAME: "visionboard:backend-hydrated",
  useBackendPlanHydration: () => ({ loading: false, result: null, error: null }),
}));

vi.mock("../../utils/app-mode", () => ({
  getAppMode: () => "demo",
  isDemoMode: () => true,
  isRealMode: () => false,
  shouldSeedDemoData: () => false,
  shouldShowBillingDebugUi: () => false,
  shouldEnable12WeekImportDryRun: () => false,
  shouldEnable12WeekCloudImport: () => false,
}));

vi.mock("@/app/features/assistant/AIAssistant", () => ({
  AIAssistant: () => null,
  dispatchOpenAssistant: vi.fn(),
}));

vi.mock("@/app/features/assistant/HeaderAssistantButton", () => ({
  HeaderAssistantButton: () => null,
  HeaderAssistantNudgeBar: () => null,
}));

describe("AppShellLayout contextual ScreenGuide compass trigger", () => {
  beforeAll(async () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 1280 });
    // Preload lazy MotionPageTransition so React Suspense does not unmount the outlet mid-click on the first test.
    await import("../motion/MotionPageTransition");
  });

  beforeEach(() => {
    localStorage.clear();
    resetUserDataCache();
    localStorage.setItem("visionboard_new_user_guide_seen_at", new Date().toISOString());
    localStorage.setItem("visionboard_first_run_guidance_completed_at", new Date().toISOString());

    const userData = createEmptyUserData({
      currentStorageVersion: CURRENT_STORAGE_VERSION,
      defaultAppPreferences: DEFAULT_APP_PREFERENCES,
      motivationalQuotes: MOTIVATIONAL_QUOTES,
    });
    userData.onboardingCompleted = true;
    saveUserData(userData);

    authContextMock.useAuthContext.mockReturnValue({
      user: { uid: "u-guide", email: "guide@example.com", displayName: "Minh Anh", emailVerified: true },
      userProfile: { id: "u-guide", email: "guide@example.com", name: "Minh Anh" },
      userProfileLoading: false,
      userProfileError: null,
      authLoading: false,
      error: null,
      logout: vi.fn().mockResolvedValue(undefined),
      refreshUserProfile: vi.fn(),
      isConfigured: false,
    });
  });

  it.each([
    {
      path: "/journal",
      screenId: SCREEN_GUIDES.reflectionJournal.screenId,
      expectedTitle: SCREEN_GUIDES.reflectionJournal.title,
      Component: ReflectionJournal,
    },
    {
      path: "/gallery",
      screenId: SCREEN_GUIDES.visionBoardGallery.screenId,
      expectedTitle: SCREEN_GUIDES.visionBoardGallery.title,
      Component: VisionBoardGallery,
    },
    {
      path: "/settings",
      screenId: SCREEN_GUIDES.settings.screenId,
      expectedTitle: SCREEN_GUIDES.settings.title,
      Component: SettingsPage,
    },
  ])(
    "opens the real ScreenGuide and clears unseen dot when clicking compass button on $path",
    async ({ path, screenId, expectedTitle, Component }) => {
      const router = createMemoryRouter(
        [
          {
            path: "/",
            element: <RootLayout />,
            children: [{ path: path.slice(1), element: <Component /> }],
          },
        ],
        { initialEntries: [path] },
      );

      render(<RouterProvider router={router} />);

      await screen.findByRole("heading", { level: 1 }, { timeout: 5000 });
      const compassButton = await screen.findByRole("button", { name: "Mở hướng dẫn sử dụng" }, { timeout: 5000 });
      expect(compassButton.querySelector("span.rounded-full")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: `Hướng dẫn nhanh: ${expectedTitle}` })).not.toBeInTheDocument();

      fireEvent.click(compassButton);

      expect(await screen.findByRole("dialog", { name: expectedTitle }, { timeout: 5000 })).toBeInTheDocument();
      expect(localStorage.getItem(`${SCREEN_GUIDE_SEEN_STORAGE_PREFIX}${screenId}`)).toBe("true");

      await waitFor(
        () => {
          expect(compassButton.querySelector("span.rounded-full")).not.toBeInTheDocument();
        },
        { timeout: 5000 },
      );

      fireEvent.click(screen.getByRole("button", { name: "Tôi đã hiểu" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog", { name: expectedTitle })).not.toBeInTheDocument();
      });
    },
  );
});
