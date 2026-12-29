import {
  ChevronRight,
  Compass,
  CreditCard,
  Facebook,
  HardDrive,
  HelpCircle,
  Instagram,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings2,
  Sun,
} from "lucide-react";
import { lazy, Suspense, startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router";
import { dispatchOpenAssistant } from "@/app/features/assistant/AIAssistant";
import { AssistantPageContextProvider } from "@/app/features/assistant/AssistantPageContextProvider";
import { AutoCloudSyncProvider } from "@/features/plan12week/hooks/AutoCloudSyncProvider";
import {
  createTwelveWeekImportPayload,
  type TwelveWeekImportPayload,
} from "@/features/plan12week/persistence/twelveWeekImportPayload";
import { isApiBaseUrlConfigured } from "@/lib/api/apiClient";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  post12WeekImport,
  post12WeekImportValidation,
  type TwelveWeekImportRequest,
  type TwelveWeekImportValidationRequest,
} from "@/services/syncService";
import { BACKEND_PLAN_HYDRATION_EVENT_NAME, useBackendPlanHydration } from "../../hooks/useBackendPlanHydration";
import { startPageTour } from "../../hooks/usePageTour";
import { useTheme } from "../../hooks/useTheme";
import { isDemoMode, shouldEnable12WeekCloudImport, shouldEnable12WeekImportDryRun } from "../../utils/app-mode";
import {
  getAnonymousLocalDataMigrationCandidate,
  hasCompletedCloudImport,
  hasSkippedLocalDataMigrationPrompt,
  importAnonymousLocalDataToAccountScope,
  type LocalDataMigrationCandidate,
  markCloudImportCompleted,
  markLocalDataMigrationPromptSkipped,
} from "../../utils/local-data-migration";
import { hasCompletedFirstRunGuidance, hasSeenNewUserGuide, markNewUserGuideSeen } from "../../utils/new-user-guide";
import { maybeShowBrowserReminderNotification, syncPendingOutbox } from "../../utils/production";
import {
  exportUserDataSnapshot,
  getCurrentPlan,
  getUserData,
  initializeUserData,
  trackAppEvent,
  USER_DATA_UPDATED_EVENT_NAME,
} from "../../utils/storage";
import { GracePeriodBanner } from "../billing/GracePeriodBanner";
import { AppPublicFooter } from "../layout/AppPublicFooter";
import { SCREEN_GUIDE_SEEN_EVENT, startScreenGuide, ScreenGuideContext } from "../ScreenGuide";
import { HeaderAssistantButton, HeaderAssistantNudgeBar } from "@/app/features/assistant/HeaderAssistantButton";
import { GuidedGuideContext } from "../shared/GuidedFlowShell";
import { BrandLogo } from "../shared/MascotArtwork";
import { OfflineBanner } from "../states/OfflineBanner";
import { Button } from "../ui/button";
import { LazyMindfulPlayer } from "../ui/lazy-mindful-player";
import { Toaster } from "../ui/sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { AppSidebar } from "./AppSidebar";
import type { CommandPaletteGoal } from "./CommandPalette";
import { EmailVerificationBanner } from "./EmailVerificationBanner";
import { FirstLoginRestoreToast } from "./FirstLoginRestoreToast";
import {
  createCloudImportId,
  createImportValidationRequestId,
  getErrorMessage,
  getImportValidationReportFromError,
  isRecord,
} from "./helpers";
import { useEntitlementsAutoSync } from "./hooks/useEntitlementsAutoSync";
import { usePageViewAnalytics } from "./hooks/usePageViewAnalytics";
import { useCommandPaletteHotkey, useWarmPrefetch } from "./hooks/useUiBootstrap";
import type { CloudImportDryRunResult, CloudImportResult } from "./LocalDataMigrationPrompt";
import {
  buildAuthPath,
  getNavItemsForState,
  isActiveRoute,
  MOBILE_NAV_LABELS,
  NAV_ITEMS,
  prefetchRoute,
} from "./navConfig";
import { GUIDED_PATHS, applyRouteDocumentMetadata, getRouteMeta } from "./routeMeta";
import { SyncStatusPill } from "./SyncStatusPill";
import {
  buildLoginRedirect,
  isAuthProtectedPath,
  isPublicBillingPlanPath,
  isPublicCheckoutPath,
  useWorkspaceGate,
} from "./useWorkspaceGate";

const AIAssistant = lazy(() =>
  import("@/app/features/assistant/AIAssistant").then((module) => ({
    default: module.AIAssistant,
  })),
);

const CommandPalette = lazy(() =>
  import("./CommandPalette").then((module) => ({
    default: module.CommandPalette,
  })),
);

const LocalDataMigrationPrompt = lazy(() =>
  import("./LocalDataMigrationPrompt").then((module) => ({
    default: module.LocalDataMigrationPrompt,
  })),
);

const MotionPageTransition = lazy(() =>
  import("../motion/MotionPageTransition").then((module) => ({
    default: module.MotionPageTransition,
  })),
);

const MotivationalReminder = lazy(() =>
  import("../MotivationalReminder").then((module) => ({
    default: module.MotivationalReminder,
  })),
);

const NewUserGuideDialog = lazy(() =>
  import("../NewUserGuide").then((module) => ({
    default: module.NewUserGuideDialog,
  })),
);

type ContextualGuide = { kind: "spotlight"; tourName: string } | { kind: "screen"; screenId: string };

function normalizePathname(pathname: string): string {
  if (pathname === "/") return pathname;
  return pathname.replace(/\/+$/, "");
}

function getContextualGuide(pathname: string, isSignedOutVisitor: boolean): ContextualGuide | null {
  const normalizedPathname = normalizePathname(pathname);

  if (!isSignedOutVisitor) {
    if (normalizedPathname === "/" || normalizedPathname.startsWith("/dashboard")) {
      return { kind: "spotlight", tourName: "dashboard" };
    }
    if (normalizedPathname.startsWith("/goals")) return { kind: "spotlight", tourName: "goaltracker" };
    if (normalizedPathname.startsWith("/12-week-system")) {
      return { kind: "spotlight", tourName: "twelve-week-system" };
    }
  }

  if (normalizedPathname.startsWith("/onboarding")) return { kind: "screen", screenId: "onboarding" };
  if (normalizedPathname.startsWith("/vision-board")) return { kind: "screen", screenId: "vision-board-editor" };
  if (normalizedPathname.startsWith("/vision")) return { kind: "screen", screenId: "aspirational-vision" };
  if (normalizedPathname.startsWith("/life-balance")) return { kind: "screen", screenId: "life-balance" };
  if (normalizedPathname.startsWith("/life-insight")) return { kind: "screen", screenId: "life-insight" };
  if (normalizedPathname.startsWith("/smart-goal-setup")) return { kind: "screen", screenId: "smart-goal" };
  if (normalizedPathname.startsWith("/feasibility")) return { kind: "screen", screenId: "feasibility" };
  if (normalizedPathname.startsWith("/12-week-setup") || normalizedPathname.startsWith("/12-week-plan-setup")) {
    return { kind: "screen", screenId: "12-week-setup" };
  }
  if (normalizedPathname.startsWith("/12-week-plan-overview") || normalizedPathname.startsWith("/today")) {
    return { kind: "spotlight", tourName: "twelve-week-system" };
  }
  if (normalizedPathname.startsWith("/gallery")) return { kind: "screen", screenId: "vision-board-gallery" };
  if (normalizedPathname.startsWith("/journal")) return { kind: "screen", screenId: "reflection-journal" };
  if (normalizedPathname.startsWith("/settings")) return { kind: "screen", screenId: "settings" };
  if (normalizedPathname === "/billing" || normalizedPathname === "/billing/plan") {
    return { kind: "screen", screenId: "billing-plan" };
  }

  return null;
}

export function RootLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  // Assistant only available on core flow routes (real mode)
  const ASSISTANT_ROUTES = new Set([
    "/",
    "/onboarding",
    "/goals",
    "/life-balance",
    "/life-insight",
    "/smart-goal-setup",
    "/feasibility",
    "/12-week-setup",
    "/12-week-system",

    "/journal",
  ]);
  const showAssistant = ASSISTANT_ROUTES.has(location.pathname);
  const outlet = useOutlet();
  const demoMode = isDemoMode();
  const {
    authLoading,
    isConfigured,
    logout,
    user,
    userProfile,
    userProfileError,
    userProfileLoading,
  } = useAuthContext();
  const backendPlanHydration = useBackendPlanHydration({
    enabled: !demoMode && isConfigured && Boolean(userProfile),
    scopeKey: userProfile?.id ?? null,
  });
  const { resolvedTheme, setTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [assistantRequested, setAssistantRequested] = useState(false);

  useCommandPaletteHotkey(setCommandPaletteOpen);
  const [guideUserData, setGuideUserData] = useState(() => getUserData());
  const [guideSeenTick, setGuideSeenTick] = useState(0);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [hasGuidedHeaderSlot, setHasGuidedHeaderSlot] = useState(false);
  const welcomeGuideOpenedThisSessionRef = useRef(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [localDataMigrationCandidate, setLocalDataMigrationCandidate] = useState<LocalDataMigrationCandidate | null>(
    null,
  );
  const [isLocalDataMigrationPromptOpen, setIsLocalDataMigrationPromptOpen] = useState(false);

  const handleOpenAssistant = useCallback(() => {
    setAssistantRequested(true);
    window.requestAnimationFrame(() => {
      dispatchOpenAssistant();
    });
  }, []);

  const routeScrollKey = `${location.pathname}${location.search}`;
  const currentRouteKey = `${routeScrollKey}${location.hash}`;
  const { shouldRedirectToLogin, shouldShowWorkspaceGate, shouldWaitForWorkspace } = useWorkspaceGate({
    authLoading,
    backendHydrationLoading: backendPlanHydration.loading,
    demoMode,
    isConfigured,
    pathname: location.pathname,
    user,
    userProfile,
    userProfileError,
    userProfileLoading,
  });

  const navigateAppRoute = useCallback(
    (path: string) => {
      const targetUrl = new URL(path, window.location.origin);
      const targetRouteKey = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;

      if (currentRouteKey === targetRouteKey) return;

      startTransition(() => {
        navigate(path);
      });
    },
    [currentRouteKey, navigate],
  );

  useLayoutEffect(() => {
    if (!routeScrollKey || typeof window === "undefined" || location.hash) return;

    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.hash, routeScrollKey]);

  useEffect(() => {
    const userData = initializeUserData();
    setGuideUserData(userData);
  }, []);

  // location.hash and location.search are intentionally omitted from deps. They are only
  // read inside buildLoginRedirect() which already runs when shouldRedirectToLogin /
  // pathname change. Including them caused the effect (and its synchronous getUserData())
  // to fire on every hash / query-string change inside the same page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see comment above
  useEffect(() => {
    if (userProfile?.role === "admin") {
      if (!location.pathname.startsWith("/admin/")) {
        navigate("/admin/dashboard", { replace: true });
      }
      return;
    }

    if (shouldRedirectToLogin) {
      const { destination, loginPath } = buildLoginRedirect(location.pathname, location.search, location.hash);
      navigate(loginPath, { replace: true, state: { from: destination } });
      return;
    }

    if (shouldWaitForWorkspace) {
      return;
    }

    const userData = getUserData();
    setGuideUserData(userData);

    if (!demoMode && (isAuthProtectedPath(location.pathname) || isPublicCheckoutPath(location.pathname))) return;

    // Only force first-time users onto /onboarding once. If they explicitly
    // chose "Để sau" / "Thoát" during this session, respect that and let them
    // explore the dashboard. The flag lives in sessionStorage so a fresh tab
    // still nudges them back to onboarding.
    const onboardingDeferred =
      typeof window !== "undefined" && window.sessionStorage.getItem("onboarding-deferred") === "1";

    // Fresh browser/incognito chưa có userData.onboardingCompleted=true trong
    // localStorage. Nhưng nếu backend trả userProfile.onboardingCompletedAt
    // (user đã onboard từ trước trên thiết bị khác), không được bounce về
    // /onboarding — họ đã làm rồi. P1 audit 2026-05-24 phát hiện regression
    // này khi /api/auth/profile bị rate-limit → cache profile vẫn có
    // onboardingCompletedAt nên ta tin nó.
    const hasServerOnboardingFlag = Boolean(userProfile?.onboardingCompletedAt);

    // Nếu user đã có 12-week plan (đồng bộ từ tài khoản hoặc setup trên thiết
    // bị khác) thì coi như đã qua onboarding — đừng bounce về /onboarding
    // làm họ confused. Verify 2026-05-24 trên prod với account vqkklr0@: có
    // plan đầy đủ nhưng cả 2 flag onboardingCompleted đều false → bị bounce.
    // Dùng cả userData (snapshot ngay) và guideUserData (re-render sau backend
    // hydrate event) để cover race condition khi plan đến từ cloud sau khi
    // user vừa login lần đầu.
    const hasTwelveWeekPlan =
      userData.goals?.some((goal) => Boolean(goal.twelveWeekSystem)) ||
      guideUserData.goals?.some((goal) => Boolean(goal.twelveWeekSystem)) ||
      false;

    if (
      !demoMode &&
      user &&
      !userData.onboardingCompleted &&
      !hasServerOnboardingFlag &&
      !hasTwelveWeekPlan &&
      !onboardingDeferred &&
      location.pathname !== "/onboarding" &&
      !isPublicBillingPlanPath(location.pathname)
    ) {
      navigate("/onboarding");
    }
  }, [
    demoMode,
    guideUserData.goals,
    location.pathname,
    navigate,
    shouldRedirectToLogin,
    shouldWaitForWorkspace,
    user,
    userProfile?.onboardingCompletedAt,
    userProfile?.role,
  ]);

  useEffect(() => {
    if (location.pathname) {
      setMobileMenuOpen(false);
      // Note: guideUserData is refreshed by the USER_DATA_UPDATED_EVENT_NAME +
      // BACKEND_PLAN_HYDRATION_EVENT_NAME listeners below. Re-reading on every navigate is
      // redundant and adds a synchronous localStorage parse to each route change.
      applyRouteDocumentMetadata(location.pathname);
    }
  }, [location.pathname]);

  useEntitlementsAutoSync({
    demoMode,
    isConfigured,
    user,
    userProfile,
    onPlanUpgraded: () => setGuideUserData(getUserData()),
  });

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";

    if (!mobileMenuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOpenGuide = () => {
      setGuideUserData(getUserData());
      setIsGuideOpen(true);
    };
    const handleBackendHydrated = () => {
      setGuideUserData(getUserData());
    };
    window.addEventListener("visionboard:open-guide", handleOpenGuide);
    window.addEventListener(USER_DATA_UPDATED_EVENT_NAME, handleBackendHydrated);
    window.addEventListener(BACKEND_PLAN_HYDRATION_EVENT_NAME, handleBackendHydrated);

    return () => {
      window.removeEventListener("visionboard:open-guide", handleOpenGuide);
      window.removeEventListener(USER_DATA_UPDATED_EVENT_NAME, handleBackendHydrated);
      window.removeEventListener(BACKEND_PLAN_HYDRATION_EVENT_NAME, handleBackendHydrated);
    };
  }, []);

  useEffect(() => {
    if (demoMode || shouldShowWorkspaceGate || !user) {
      setLocalDataMigrationCandidate(null);
      setIsLocalDataMigrationPromptOpen(false);
      return;
    }

    const candidate = getAnonymousLocalDataMigrationCandidate();
    if (!candidate || hasSkippedLocalDataMigrationPrompt(user.uid, candidate.fingerprint)) {
      setLocalDataMigrationCandidate(null);
      setIsLocalDataMigrationPromptOpen(false);
      return;
    }

    // Tự động import — không hiện dialog cho người dùng
    const result = importAnonymousLocalDataToAccountScope(user.uid, candidate.fingerprint);
    markLocalDataMigrationPromptSkipped(user.uid, candidate.fingerprint);
    if (result.status === "imported" || result.status === "merged") {
      setGuideUserData(getUserData());
    }
    setLocalDataMigrationCandidate(null);
    setIsLocalDataMigrationPromptOpen(false);
  }, [demoMode, shouldShowWorkspaceGate, user]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    if (!demoMode && !user) {
      return;
    }

    const runBackgroundSync = () => {
      void syncPendingOutbox();
      maybeShowBrowserReminderNotification();
    };

    runBackgroundSync();

    const handleFocus = () => {
      maybeShowBrowserReminderNotification();
    };

    const handleOnline = () => {
      runBackgroundSync();
    };

    const intervalId = window.setInterval(() => {
      maybeShowBrowserReminderNotification();
    }, 60_000);

    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
    };
  }, [demoMode, user]);

  useWarmPrefetch(demoMode || Boolean(user));
  usePageViewAnalytics(Boolean(user));

  const isActive = (path: string) => isActiveRoute(location.pathname, path);

  const handlePrefetch = useCallback((path: string) => prefetchRoute(path), []);
  const handleAuthNavigate = useCallback(
    (mode: "signin" | "signup") => {
      navigate(buildAuthPath(mode, location.pathname, location.search, location.hash));
    },
    [location.hash, location.pathname, location.search, navigate],
  );

  const pageMeta = getRouteMeta(location.pathname);
  const isSignedOutVisitor = isConfigured && !user;
  const { bottomNavItems, primaryNavItems, secondaryNavItems } =
    getNavItemsForState(isSignedOutVisitor);
  const mobileMorePaths = ["/journal", "/gallery", "/life-balance", "/achievements", "/order"];
  const mobileMoreNavItems = NAV_ITEMS.filter((item) => mobileMorePaths.includes(item.path));
  const isMoreNavActive = mobileMenuOpen || secondaryNavItems.some((item) => isActive(item.path)) || isActive("/journal") || isActive("/settings");
  const accountLabel = userProfile?.displayName || user?.displayName || user?.email || "Khách";
  const accountEmail = user?.email || userProfile?.email || "";
  const currentAccountPlanCode = getCurrentPlan(guideUserData);
  const accountPlanLabel = currentAccountPlanCode === "PLUS" ? "Plus" : "Miễn phí";
  const accountAvatarLabel = (accountLabel || accountEmail || "A").trim().slice(0, 1).toUpperCase();
  const normalizedPathname = normalizePathname(location.pathname);
  const isPublicLanding = !user && normalizedPathname === "/";
  const isTwelveWeekExecutionWorkspace = normalizedPathname.startsWith("/12-week-system");
  const isOrderMobileStickyFooterRoute = normalizedPathname === "/order";
  const isBillingConfirmMobileStickyFooterRoute = normalizedPathname === "/billing/confirm";
  const hasRouteMobileStickyFooterBar =
    isOrderMobileStickyFooterRoute || isBillingConfirmMobileStickyFooterRoute;
  const suppressAutoWelcomeGuide =
    normalizedPathname.startsWith("/admin") ||
    normalizedPathname.startsWith("/vision-board") ||
    normalizedPathname.startsWith("/gallery");
  const commandPaletteGoals: CommandPaletteGoal[] = (guideUserData.goals ?? []).slice(0, 12).map((goal) => ({
    id: goal.id,
    title: goal.title || "Mục tiêu chưa đặt tên",
    hasTwelveWeek: Boolean(goal.twelveWeekSystem),
  }));

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleGuideSeen = () => {
      setGuideSeenTick((tick) => tick + 1);
    };
    window.addEventListener(SCREEN_GUIDE_SEEN_EVENT, handleGuideSeen);
    return () => window.removeEventListener(SCREEN_GUIDE_SEEN_EVENT, handleGuideSeen);
  }, []);

  const hasUnseenContextualGuide = (() => {
    void guideSeenTick;
    if (typeof window === "undefined") return false;

    const contextualGuide = getContextualGuide(location.pathname, isSignedOutVisitor);
    if (!contextualGuide) return false;

    try {
      if (contextualGuide.kind === "screen") {
        return window.localStorage.getItem(`visionboard_screen_guide_seen:${contextualGuide.screenId}`) !== "true";
      }

      return window.localStorage.getItem(`visionboard_page_tour_seen:${contextualGuide.tourName}`) !== "true";
    } catch {
      return false;
    }
  })();

  const handleOpenGuide = useCallback(() => {
    const contextualGuide = getContextualGuide(location.pathname, isSignedOutVisitor);
    if (contextualGuide?.kind === "spotlight") {
      startPageTour(contextualGuide.tourName, { force: true });
      return;
    }
    if (contextualGuide?.kind === "screen") {
      startScreenGuide(contextualGuide.screenId, { force: true });
      return;
    }

    setGuideUserData(getUserData());
    setIsGuideOpen(true);
  }, [isSignedOutVisitor, location.pathname]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      isPublicLanding ||
      suppressAutoWelcomeGuide ||
      isSignedOutVisitor ||
      shouldShowWorkspaceGate ||
      shouldWaitForWorkspace ||
      hasSeenNewUserGuide() ||
      hasCompletedFirstRunGuidance()
    ) {
      return;
    }

    welcomeGuideOpenedThisSessionRef.current = true;
    setGuideUserData(getUserData());
    setIsGuideOpen(true);
    markNewUserGuideSeen();
  }, [isPublicLanding, isSignedOutVisitor, shouldShowWorkspaceGate, shouldWaitForWorkspace, suppressAutoWelcomeGuide]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      shouldShowWorkspaceGate ||
      shouldWaitForWorkspace ||
      isGuideOpen ||
      welcomeGuideOpenedThisSessionRef.current ||
      !hasSeenNewUserGuide() ||
      hasCompletedFirstRunGuidance()
    ) {
      return undefined;
    }

    const contextualGuide = getContextualGuide(location.pathname, isSignedOutVisitor);
    if (contextualGuide?.kind !== "spotlight") {
      return undefined;
    }

    // Let the routed page mount its tour listener and target elements before
    // asking the tour to open. If the welcome overview opened in this session,
    // skip the automatic tour so both guidance layers never stack.
    const timer = window.setTimeout(() => {
      startPageTour(contextualGuide.tourName);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [isGuideOpen, isSignedOutVisitor, location.pathname, shouldShowWorkspaceGate, shouldWaitForWorkspace]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleSkipLocalDataMigration = useCallback(() => {
    if (user?.uid && localDataMigrationCandidate) {
      markLocalDataMigrationPromptSkipped(user.uid, localDataMigrationCandidate.fingerprint);
    }

    setIsLocalDataMigrationPromptOpen(false);
    setLocalDataMigrationCandidate(null);
  }, [localDataMigrationCandidate, user?.uid]);

  const handleImportLocalDataMigration = useCallback(() => {
    if (!user?.uid || !localDataMigrationCandidate) {
      return { status: "inactive_auth_scope" as const };
    }

    const result = importAnonymousLocalDataToAccountScope(user.uid, localDataMigrationCandidate.fingerprint);
    if (result.status === "imported") {
      markLocalDataMigrationPromptSkipped(user.uid, localDataMigrationCandidate.fingerprint);
      setGuideUserData(getUserData());
    }

    return result;
  }, [localDataMigrationCandidate, user?.uid]);

  const cloudImportDryRunEnabled =
    !demoMode && Boolean(user) && isApiBaseUrlConfigured() && shouldEnable12WeekImportDryRun();
  const cloudImportDryRunUnavailableReason = demoMode
    ? "Dữ liệu hiện chỉ lưu trên trình duyệt này, chưa bật nhập dữ liệu tài khoản."
    : !user
      ? "Bạn cần đăng nhập trước khi kiểm tra dữ liệu tài khoản."
      : !isApiBaseUrlConfigured()
        ? "Kết nối tài khoản chưa được cấu hình cho không gian làm việc này."
        : !shouldEnable12WeekImportDryRun()
          ? "Kiểm tra dữ liệu trước khi đồng bộ chưa được bật."
          : undefined;

  const handleValidateCloudImport = useCallback(async (): Promise<CloudImportDryRunResult> => {
    if (demoMode) {
      return {
        status: "skipped",
        message: "Dữ liệu hiện chỉ lưu trên trình duyệt này, chưa bật nhập dữ liệu tài khoản.",
      };
    }

    if (!user?.uid) {
      return {
        status: "skipped",
        message: "Bạn cần đăng nhập trước khi kiểm tra dữ liệu tài khoản.",
      };
    }

    if (!isApiBaseUrlConfigured()) {
      return {
        status: "skipped",
        message: "Kết nối tài khoản chưa được cấu hình cho không gian làm việc này.",
      };
    }

    if (!shouldEnable12WeekImportDryRun()) {
      return {
        status: "skipped",
        message: "Kiểm tra dữ liệu trước khi đồng bộ chưa được bật.",
      };
    }

    const importPayloads = getUserData()
      .goals.map(createTwelveWeekImportPayload)
      .filter((payload): payload is TwelveWeekImportPayload => Boolean(payload));
    if (importPayloads.length === 0) {
      return {
        status: "skipped",
        message: "Tài khoản này chưa có dữ liệu 12 tuần để kiểm tra.",
      };
    }

    const requestId = createImportValidationRequestId();
    const request: TwelveWeekImportValidationRequest = {
      requestId,
      idempotencyKey: `account_scope_import_dry_run:${requestId}`,
      source: "account_scope_import_dry_run",
      mode: "validate_only",
      workspace: {
        goals: importPayloads,
      },
    };

    try {
      const report = await post12WeekImportValidation(request);
      return {
        status: report.status === "valid" ? "valid" : "invalid",
        message:
          report.status === "valid"
            ? "Dữ liệu hợp lệ để đồng bộ lên tài khoản. Chưa có dữ liệu nào bị thay đổi."
            : "Dữ liệu chưa sẵn sàng để đồng bộ lên tài khoản.",
        report,
      };
    } catch (error) {
      const report = getImportValidationReportFromError(error);
      if (report) {
        return {
          status: "invalid",
          message: "Dữ liệu chưa sẵn sàng để đồng bộ lên tài khoản.",
          report,
        };
      }

      return {
        status: "error",
        message: getErrorMessage(error),
      };
    }
  }, [demoMode, user?.uid]);

  const cloudImportEnabled = !demoMode && Boolean(user) && isApiBaseUrlConfigured() && shouldEnable12WeekCloudImport();
  const cloudImportUnavailableReason = demoMode
    ? "Dữ liệu hiện chỉ lưu trên trình duyệt này, chưa bật nhập dữ liệu tài khoản."
    : !user
      ? "Bạn cần đăng nhập trước khi nhập dữ liệu tài khoản."
      : !isApiBaseUrlConfigured()
        ? "Kết nối tài khoản chưa được cấu hình cho không gian làm việc này."
        : !shouldEnable12WeekCloudImport()
          ? "Đồng bộ dữ liệu tài khoản chưa được bật."
          : undefined;
  const cloudImportAlreadyCompleted = Boolean(
    user?.uid &&
      localDataMigrationCandidate &&
      hasCompletedCloudImport(user.uid, localDataMigrationCandidate.fingerprint),
  );

  const handleCloudImport = useCallback(async (): Promise<CloudImportResult> => {
    if (demoMode) {
      return {
        status: "skipped",
        message: "Dữ liệu hiện chỉ lưu trên trình duyệt này, chưa bật nhập dữ liệu tài khoản.",
      };
    }

    if (!user?.uid) {
      return {
        status: "skipped",
        message: "Bạn cần đăng nhập trước khi nhập dữ liệu tài khoản.",
      };
    }

    if (!isApiBaseUrlConfigured()) {
      return {
        status: "skipped",
        message: "Kết nối tài khoản chưa được cấu hình cho không gian làm việc này.",
      };
    }

    if (!shouldEnable12WeekCloudImport()) {
      return {
        status: "skipped",
        message: "Đồng bộ dữ liệu tài khoản chưa được bật.",
      };
    }

    const importPayloads = getUserData()
      .goals.map(createTwelveWeekImportPayload)
      .filter((payload): payload is TwelveWeekImportPayload => Boolean(payload));
    if (importPayloads.length === 0) {
      return {
        status: "skipped",
        message: "Tài khoản này chưa có dữ liệu 12 tuần để đồng bộ.",
      };
    }

    // Safe analytics: only counts, no raw text
    trackAppEvent("cloud_import_started", undefined, {
      goalCount: String(importPayloads.length),
      source: "local_data_migration_prompt",
    });

    const importId = createCloudImportId();
    const request: TwelveWeekImportRequest = {
      importId,
      idempotencyKey: `account_scope_cloud_import:${importId}`,
      source: "account_scope_cloud_import",
      workspace: {
        goals: importPayloads,
      },
    };

    try {
      const response = await post12WeekImport(request);
      const succeeded = response.status === "applied" || response.status === "duplicate";

      if (succeeded && localDataMigrationCandidate) {
        markCloudImportCompleted(user.uid, localDataMigrationCandidate.fingerprint);
      }

      // Safe analytics: only status, no raw text
      trackAppEvent(succeeded ? "cloud_import_succeeded" : "cloud_import_partial", undefined, {
        status: response.status,
        importId,
      });

      return {
        status: response.status,
        message:
          response.status === "applied"
            ? "Dữ liệu đã được đồng bộ lên tài khoản thành công."
            : response.status === "duplicate"
              ? "Dữ liệu này đã được đồng bộ lên tài khoản trước đó."
              : response.status === "partial"
                ? "Đồng bộ dữ liệu thành công một phần. Một số mục có thể chưa được lưu."
                : response.message || "Đồng bộ dữ liệu thất bại.",
        response,
      };
    } catch (error) {
      // Safe analytics: only error code, no raw text
      trackAppEvent("cloud_import_failed", undefined, {
        errorCode: isRecord(error) && typeof error.errorCode === "string" ? error.errorCode : "unknown",
        importId,
      });

      return {
        status: "error",
        message:
          isRecord(error) && typeof error.message === "string" && error.message.trim()
            ? error.message
            : "Không thể đồng bộ dữ liệu tài khoản lúc này. Dữ liệu trên thiết bị vẫn an toàn.",
      };
    }
  }, [demoMode, localDataMigrationCandidate, user?.uid]);

  const handleExportBackup = useCallback(() => {
    try {
      const backupJson = exportUserDataSnapshot();
      const blob = new Blob([backupJson], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `visionboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      // best-effort backup
    }
  }, []);

  const shouldShowLocalDataMigrationPrompt = Boolean(localDataMigrationCandidate && isLocalDataMigrationPromptOpen);
  const localDataMigrationPrompt = shouldShowLocalDataMigrationPrompt ? (
    <Suspense fallback={null}>
      <LocalDataMigrationPrompt
        candidate={localDataMigrationCandidate}
        open={shouldShowLocalDataMigrationPrompt}
        onImport={handleImportLocalDataMigration}
        onValidateCloudImport={handleValidateCloudImport}
        onCloudImport={handleCloudImport}
        cloudImportDryRunEnabled={cloudImportDryRunEnabled}
        cloudImportEnabled={cloudImportEnabled}
        cloudImportUnavailableReason={cloudImportUnavailableReason}
        cloudImportDryRunUnavailableReason={cloudImportDryRunUnavailableReason}
        cloudImportAlreadyCompleted={cloudImportAlreadyCompleted}
        onExportBackup={handleExportBackup}
        onSkip={handleSkipLocalDataMigration}
      />
    </Suspense>
  ) : null;

  const pageTransitionContent = user ? (
    <Suspense fallback={outlet}>
      <MotionPageTransition pageKey={location.pathname}>{outlet}</MotionPageTransition>
    </Suspense>
  ) : (
    outlet
  );

  if (GUIDED_PATHS.has(location.pathname)) {
    return (
      <AutoCloudSyncProvider>
        <AssistantPageContextProvider>
          <ScreenGuideContext.Provider value={true}>
          <GuidedGuideContext.Provider
            value={{
              openGuide: handleOpenGuide,
              hasUnseen: hasUnseenContextualGuide,
              registerGuideSlot: setHasGuidedHeaderSlot,
            }}
          >
          <div className="app-shell min-h-screen bg-app-bg">
            <OfflineBanner />
            <a href="#main-content" className="skip-to-content">
              Bỏ qua điều hướng
            </a>
            <EmailVerificationBanner />
            <GracePeriodBanner />
            {demoMode ? (
              <div
                role="note"
                className="border-b border-[color:var(--color-info-border)] bg-[color:var(--color-info-bg)] px-4 py-1.5 text-center text-xs font-medium text-[color:var(--color-info-fg)] sm:px-6"
              >
                <HardDrive className="mr-1 inline h-3 w-3 align-text-bottom" aria-hidden="true" />
                Bản demo · Dữ liệu lưu trên trình duyệt này.
              </div>
            ) : null}
            <main id="main-content" className="relative" aria-label="Nội dung trang">
              {hasGuidedHeaderSlot ? null : (
              <div className="pointer-events-none sticky top-3 z-40 mx-auto flex w-full max-w-6xl justify-end px-3 pt-3 sm:px-6">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="pointer-events-auto relative border-app-line bg-app-surface/95 text-app-ink-soft shadow-app-sm backdrop-blur hover:text-app-ink"
                      onClick={handleOpenGuide}
                      data-screen-guide-anchor="true"
                      aria-label="Mở hướng dẫn sử dụng"
                    >
                      <Compass className="size-4" aria-hidden="true" />
                      {hasUnseenContextualGuide ? (
                        <span className="absolute -right-0.5 -top-0.5 flex size-2" aria-hidden="true">
                          <span className="absolute inline-flex size-full rounded-full bg-app-accent/70 motion-safe:animate-ping" />
                          <span className="relative inline-flex size-2 rounded-full bg-app-accent" />
                        </span>
                      ) : null}
                      <span className="hidden sm:inline">Hướng dẫn</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" align="end">
                    Hướng dẫn sử dụng
                  </TooltipContent>
                </Tooltip>
              </div>
              )}
              {pageTransitionContent}
              {localDataMigrationPrompt}

              <Toaster />
            </main>
            {showAssistant && user ? (
              <Suspense fallback={null}>
                <AIAssistant />
              </Suspense>
            ) : null}
          </div>
          </GuidedGuideContext.Provider>
          </ScreenGuideContext.Provider>
        </AssistantPageContextProvider>
      </AutoCloudSyncProvider>
    );
  }

  // Landing public "Dear Our Future" dựng header + footer riêng (kèm Đăng nhập/
  // Đăng ký/âm thanh tập trung), nên ẩn chrome mặc định của shell ở route "/".
  // Dùng !user (không phụ thuộc isConfigured) để khớp điều kiện Dashboard hiển thị
  // PublicVisitorView — tránh trùng header khi demo chưa cấu hình Firebase.
  const isAdminRoute = location.pathname.startsWith("/admin/");
  const showSidebar = !isSignedOutVisitor && !isPublicLanding && !isAdminRoute;

  return (
    <AutoCloudSyncProvider>
      <AssistantPageContextProvider>
        <ScreenGuideContext.Provider value={showSidebar}>
        <div className="app-shell min-h-screen">
          <OfflineBanner />
          <a href="#main-content" className="skip-to-content">
            Bỏ qua điều hướng
          </a>
          <EmailVerificationBanner />
          <GracePeriodBanner />

          {showSidebar ? (
            <AppSidebar
              primaryNavItems={primaryNavItems}
              secondaryNavItems={secondaryNavItems}
              isActive={isActive}
              onNavigate={navigateAppRoute}
              onPrefetch={handlePrefetch}
              onOpenGuide={handleOpenGuide}
              resolvedTheme={resolvedTheme === "dark" ? "dark" : "light"}
              onToggleTheme={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              demoMode={demoMode}
              user={
                user
                  ? {
                      email: accountEmail || null,
                      displayName: accountLabel || null,
                      avatarLetter: accountAvatarLabel,
                      planLabel: accountPlanLabel,
                    }
                  : null
              }
              onAuthNavigate={handleAuthNavigate}
              onOpenSettings={() => navigateAppRoute("/settings")}
              onOpenAccountInfo={() => navigateAppRoute("/settings")}
              onOpenBilling={() => navigateAppRoute("/billing/plan")}
              onSignOut={() => {
                void handleSignOut();
              }}
              isSigningOut={isSigningOut}
              shellBadgeStyle={{}}
            />
          ) : null}

          <div className={showSidebar ? "flex min-h-screen flex-1 flex-col lg:pl-[248px]" : "flex min-h-screen flex-1 flex-col"}>
            {/* Mobile / signed-out header */}
            {isPublicLanding || isAdminRoute ? null : (
              <header
                className={
                  showSidebar
                    ? "sticky top-0 z-40 flex h-16 items-center justify-between bg-app-bg px-5 pr-3 lg:hidden"
                    : "sticky top-0 z-40 flex h-16 items-center justify-between border-b border-app-line bg-app-surface px-5 lg:h-[76px] lg:px-10"
                }
              >
                <button
                  type="button"
                  onClick={() => navigateAppRoute("/")}
                  className="flex items-center rounded-[10px] py-1 text-left transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  aria-label="Về trang chủ Dear Our Future"
                >
                  <BrandLogo compact />
                </button>

                {showSidebar ? (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setCommandPaletteOpen(true)}
                      aria-label="Tìm trang hoặc mục tiêu"
                      className="flex size-11 items-center justify-center rounded-[10px] text-app-ink transition-colors hover:bg-app-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    >
                      <Search className="size-5" strokeWidth={1.8} />
                    </button>
                    {user ? (
                      <HeaderAssistantButton
                        variant="mobile"
                        onOpenAssistant={handleOpenAssistant}
                        showNudgeBubble={false}
                      />
                    ) : null}
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAuthNavigate("signin")}
                      className="px-2.5 text-[13px] text-app-accent border-app-line bg-app-surface hover:bg-app-bg-subtle sm:px-3.5 sm:text-[14px]"
                    >
                      Đăng nhập
                    </Button>
                    <Button size="sm" onClick={() => handleAuthNavigate("signup")} className="px-3 text-[13px] sm:px-3.5 sm:text-[14px]">
                      Bắt đầu
                    </Button>
                  </div>
                )}
              </header>
            )}

            {/* Mobile "Thêm" menu overlay (Screen 59) */}
            {mobileMenuOpen && showSidebar ? (
              <div
                id="mobile-nav-menu"
                className="fixed inset-x-0 bottom-[64px] top-16 z-40 overflow-y-auto bg-app-bg px-5 py-5 lg:hidden"
              >
                <div className="mx-auto flex max-w-lg flex-col gap-5 pb-6">
                  {user ? (
                    <div className="flex items-center gap-3">
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-app-accent-soft text-[15px] font-bold text-app-accent"
                        aria-hidden="true"
                      >
                        {accountAvatarLabel}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-app-ink">{accountLabel}</p>
                        <p className="truncate text-[13px] text-app-ink-muted">Gói {accountPlanLabel}</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          navigateAppRoute("/billing/plan");
                        }}
                      >
                        {accountPlanLabel === "Plus" ? "Quản lý gói" : "Xem Plus"}
                      </Button>
                    </div>
                  ) : null}

                  <div className="overflow-hidden rounded-card border border-app-line bg-app-surface divide-y divide-app-line">
                    {mobileMoreNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.path);
                      return (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            navigateAppRoute(item.path);
                          }}
                          className={`flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors ${
                            active ? "bg-app-accent-soft text-app-accent" : "text-app-ink hover:bg-app-bg-subtle"
                          }`}
                          aria-current={active ? "page" : undefined}
                        >
                          <Icon className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                          <span className="flex-1 text-[16px] font-semibold">{item.label}</span>
                          <ChevronRight className="size-5 shrink-0 text-app-ink-muted" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="overflow-hidden rounded-card border border-app-line bg-app-surface divide-y divide-app-line">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigateAppRoute("/settings");
                      }}
                      className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left text-app-ink hover:bg-app-bg-subtle"
                    >
                      <Settings2 className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                      <span className="flex-1 text-[16px] font-semibold">Cài đặt</span>
                      <ChevronRight className="size-5 shrink-0 text-app-ink-muted" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigateAppRoute("/billing/plan");
                      }}
                      className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left text-app-ink hover:bg-app-bg-subtle"
                    >
                      <CreditCard className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                      <span className="flex-1 text-[16px] font-semibold">Gói và thanh toán</span>
                      <ChevronRight className="size-5 shrink-0 text-app-ink-muted" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigateAppRoute("/help");
                      }}
                      className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left text-app-ink hover:bg-app-bg-subtle"
                    >
                      <HelpCircle className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                      <span className="flex-1 text-[16px] font-semibold">Trợ giúp</span>
                      <ChevronRight className="size-5 shrink-0 text-app-ink-muted" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                      className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left text-app-ink hover:bg-app-bg-subtle"
                    >
                      {resolvedTheme === "dark" ? (
                        <Sun className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                      ) : (
                        <Moon className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                      )}
                      <span className="flex-1 text-[16px] font-semibold">
                        {resolvedTheme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        handleOpenGuide();
                      }}
                      className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left text-app-ink hover:bg-app-bg-subtle"
                    >
                      <Compass className="size-[22px] shrink-0 text-app-accent" strokeWidth={1.8} />
                      <span className="flex-1 text-[16px] font-semibold">Hướng dẫn sử dụng</span>
                      <ChevronRight className="size-5 shrink-0 text-app-ink-muted" />
                    </button>
                    {user ? (
                      <button
                        type="button"
                        disabled={isSigningOut}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          void handleSignOut();
                        }}
                        className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3 text-left text-app-status-error hover:bg-app-bg-subtle disabled:opacity-50"
                      >
                        <LogOut className="size-[22px] shrink-0" strokeWidth={1.8} />
                        <span className="flex-1 text-[16px] font-semibold">Đăng xuất</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Desktop topbar (matches .top in design-mockup/source/style.css) */}
            {showSidebar ? (
              <div className="hidden lg:block">
                <div className="mx-auto flex w-full max-w-[1192px] items-center justify-between gap-4 px-12 pt-4">
                  <button
                    type="button"
                    onClick={() => setCommandPaletteOpen(true)}
                    className="flex h-11 w-[340px] items-center gap-2.5 rounded-[10px] border border-app-line bg-app-surface px-3.5 text-[15px] text-app-ink-muted transition-colors duration-150 hover:border-app-line-strong hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    aria-label="Mở command palette"
                  >
                    <Search className="size-[18px] shrink-0" strokeWidth={1.8} />
                    <span className="truncate">Tìm trang hoặc mục tiêu</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {!demoMode && user ? <SyncStatusPill compact /> : null}
                    <LazyMindfulPlayer />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={handleOpenGuide}
                          data-screen-guide-anchor="true"
                          aria-label="Mở hướng dẫn sử dụng"
                          className="relative flex size-10 items-center justify-center rounded-[10px] text-app-ink-muted transition-colors hover:bg-app-surface hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                        >
                          <Compass className="size-5" strokeWidth={1.8} />
                          {hasUnseenContextualGuide ? (
                            <span
                              className="absolute right-2 top-2 size-2 rounded-full bg-app-accent"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">Hướng dẫn sử dụng</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                          className="flex size-10 items-center justify-center rounded-[10px] text-app-ink-muted transition-colors hover:bg-app-surface hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                          aria-label={resolvedTheme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
                        >
                          {resolvedTheme === "dark" ? (
                            <Sun className="size-5" strokeWidth={1.8} />
                          ) : (
                            <Moon className="size-5" strokeWidth={1.8} />
                          )}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        {resolvedTheme === "dark" ? "Chế độ sáng" : "Chế độ tối"}
                      </TooltipContent>
                    </Tooltip>
                    {user ? (
                      <HeaderAssistantButton
                        variant="desktop"
                        onOpenAssistant={handleOpenAssistant}
                        showNudgeBubble={false}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {showSidebar && user ? <HeaderAssistantNudgeBar onOpenAssistant={handleOpenAssistant} /> : null}

            <main
              className={`relative flex-1 ${
                isSignedOutVisitor || isPublicLanding || hasRouteMobileStickyFooterBar ? "" : "main-content-mobile-pad"
              }`}
              id="main-content"
              aria-label="Nội dung trang"
            >
              {/* Screen-reader route announcer */}
              <div className="sr-only" aria-live="polite" aria-atomic="true" role="status">
                {pageMeta.label}
              </div>
              {pageTransitionContent}
              {isSignedOutVisitor && !isPublicLanding && !isTwelveWeekExecutionWorkspace ? (
                hasRouteMobileStickyFooterBar ? (
                  <div
                    className={
                      isBillingConfirmMobileStickyFooterRoute
                        ? "pb-[calc(12.25rem+env(safe-area-inset-bottom))] lg:pb-0"
                        : "pb-[calc(10.5rem+env(safe-area-inset-bottom))] lg:pb-0"
                    }
                  >
                    <AppPublicFooter />
                  </div>
                ) : (
                  <AppPublicFooter />
                )
              ) : null}
            </main>

            {user && !isTwelveWeekExecutionWorkspace && !isAdminRoute ? (
              <footer
                className={`mx-auto w-full max-w-[1192px] px-5 text-xs tracking-tight text-app-ink-muted lg:px-12 lg:pb-8 ${
                  isBillingConfirmMobileStickyFooterRoute
                    ? "pb-[calc(12.25rem+env(safe-area-inset-bottom))]"
                    : isOrderMobileStickyFooterRoute
                      ? "pb-[calc(10.5rem+env(safe-area-inset-bottom))]"
                      : "pb-24"
                }`}
              >
                <div className="flex flex-col items-center gap-3 border-t border-app-line pt-4 md:flex-row md:justify-between">
                  <div className="flex items-center justify-center gap-2 md:justify-start">
                    <span className="font-semibold">v1.0</span>
                    <span aria-hidden="true">·</span>
                    <span className="hidden max-w-[260px] truncate md:inline">{accountEmail || accountLabel}</span>
                    <span className="hidden md:inline" aria-hidden="true">
                      ·
                    </span>
                    <a
                      href="/settings"
                      className="font-semibold text-app-ink underline-offset-4 transition-colors hover:underline"
                      onClick={(event) => {
                        event.preventDefault();
                        navigateAppRoute("/settings");
                      }}
                    >
                      Cài đặt
                    </a>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href="https://www.tiktok.com/@dofexe201"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="TikTok"
                      className="inline-flex size-7 items-center justify-center rounded-full text-app-ink-muted transition-colors duration-150 hover:text-app-accent"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M19.5 6.5a5 5 0 0 1-3.5-1.5V15a5 5 0 1 1-5-5v3a2 2 0 1 0 2 2V2h3a5 5 0 0 0 3.5 3.5z" />
                      </svg>
                      <span className="sr-only">TikTok</span>
                    </a>
                    <a
                      href="https://www.instagram.com/dearourfuture"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram"
                      className="inline-flex size-7 items-center justify-center rounded-full text-app-ink-muted transition-colors duration-150 hover:text-app-accent"
                    >
                      <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sr-only">Instagram</span>
                    </a>
                    <a
                      href="https://www.facebook.com/profile.php?id=61589773962146"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="inline-flex size-7 items-center justify-center rounded-full text-app-ink-muted transition-colors duration-150 hover:text-app-accent"
                    >
                      <Facebook className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sr-only">Facebook</span>
                    </a>
                  </div>
                </div>
              </footer>
            ) : null}
          </div>

          {showSidebar ? (
            <nav
              className="bottom-nav lg:hidden"
              aria-label="Điều hướng dưới"
            >
              <div className="bottom-nav-inner">
                {bottomNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path) && !mobileMenuOpen;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      className="bottom-nav-item"
                      aria-current={active ? "page" : undefined}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigateAppRoute(item.path);
                      }}
                      onPointerEnter={() => handlePrefetch(item.path)}
                      title={item.label}
                    >
                      <div className="bottom-nav-icon">
                        <Icon className="size-[22px]" strokeWidth={active ? 2.1 : 1.8} />
                      </div>
                      <span className="bottom-nav-label">
                        {MOBILE_NAV_LABELS[item.path] ?? item.compactLabel ?? item.label}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="bottom-nav-item"
                  onClick={() => setMobileMenuOpen((open) => !open)}
                  aria-label="Thêm"
                  aria-current={isMoreNavActive ? "page" : undefined}
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-nav-menu"
                >
                  <div className="bottom-nav-icon">
                    <Menu className="size-[22px]" strokeWidth={isMoreNavActive ? 2.1 : 1.8} />
                  </div>
                  <span className="bottom-nav-label">Thêm</span>
                </button>
              </div>
            </nav>
          ) : null}

          {(demoMode || user) && !isPublicLanding ? (
            <Suspense fallback={null}>
              <MotivationalReminder />
            </Suspense>
          ) : null}
          {commandPaletteOpen ? (
            <Suspense fallback={null}>
              <CommandPalette
                open={commandPaletteOpen}
                onOpenChange={setCommandPaletteOpen}
                navItems={NAV_ITEMS}
                goals={commandPaletteGoals}
                onNavigate={navigateAppRoute}
                onOpenGoal={(goalId) => navigateAppRoute(`/goals?goal=${goalId}`)}
                onOpenTwelveWeek={(goalId) => {
                  try {
                    localStorage.setItem("latest_12_week_goal_id", goalId);
                    localStorage.setItem("latest_12_week_system_goal_id", goalId);
                  } catch {
                    /* ignore storage errors */
                  }
                  navigateAppRoute("/12-week-system");
                }}
              />
            </Suspense>
          ) : null}
          {isGuideOpen ? (
            <Suspense fallback={null}>
              <NewUserGuideDialog open={isGuideOpen} onOpenChange={setIsGuideOpen} userData={guideUserData} />
            </Suspense>
          ) : null}
          {localDataMigrationPrompt}

          <Toaster />
          {(showAssistant || assistantRequested) && user ? (
            <Suspense fallback={null}>
              <AIAssistant showFloatingTrigger={false} />
            </Suspense>
          ) : null}
        </div>
        </ScreenGuideContext.Provider>
      </AssistantPageContextProvider>
      {!demoMode && user ? <FirstLoginRestoreToast /> : null}
    </AutoCloudSyncProvider>
  );
}
