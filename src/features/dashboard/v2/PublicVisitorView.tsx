import { Volume2 } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

import { BrandLogo } from "@/app/components/shared/MascotArtwork";
import { TwelveWeekPath } from "@/app/components/shared/TwelveWeekVisuals";
import { Button } from "@/app/components/ui/button";
import { loadWithChunkReload } from "@/app/utils/chunkLoad";

import "./PublicVisitorView.css";

const PublicVisitorDeferredSections = lazy(async () => {
  const module = await loadWithChunkReload(() => import("./PublicVisitorDeferredSections"));
  return { default: module.PublicVisitorDeferredSections };
});

const PublicVisitorDeferredFooter = lazy(async () => {
  const module = await loadWithChunkReload(() => import("./PublicVisitorDeferredSections"));
  return { default: module.PublicVisitorDeferredFooter };
});

const MindfulPlayer = lazy(async () => {
  const module = await loadWithChunkReload(() => import("@/app/components/ui/mindful-player"));
  return { default: module.MindfulPlayer };
});

const BACKGROUND_DEFERRED_LOAD_MS = 1_200;
const DEFERRED_SECTION_ROOT_MARGIN = "240px 0px";
const LANDING_WIDGET_DEFER_MS = 14_000;

interface NavigatorWithConnection extends Navigator {
  connection?: {
    effectiveType?: string;
    saveData?: boolean;
  };
}

interface PublicVisitorViewProps {
  isDemo: boolean;
  hasLocalData: boolean;
  onStart: () => void;
  onStartIntent?: () => void;
  onAuthIntent?: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "auto", block: "start" });
}

function shouldAvoidBackgroundHydration(): boolean {
  if (typeof window === "undefined") return true;

  const connection = (window.navigator as NavigatorWithConnection).connection;
  if (connection?.saveData) return true;
  if (connection?.effectiveType === "slow-2g" || connection?.effectiveType === "2g") return true;

  return window.navigator.hardwareConcurrency <= 4;
}

function useLandingDeferredSections() {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [shouldLoadDeferredSections, setShouldLoadDeferredSections] = useState(false);
  const loadDeferredSections = useCallback(() => setShouldLoadDeferredSections(true), []);

  useEffect(() => {
    if (shouldLoadDeferredSections || typeof window === "undefined") return undefined;

    let idleHandle: number | null = null;
    let observer: IntersectionObserver | null = null;
    const loadWhenIdle = () => {
      if ("requestIdleCallback" in window) {
        idleHandle = window.requestIdleCallback(loadDeferredSections, { timeout: 1_800 });
        return;
      }
      loadDeferredSections();
    };
    const sentinel = sentinelRef.current;
    const canObserveSentinel = Boolean(sentinel && "IntersectionObserver" in window);
    const timerId = window.setTimeout(loadWhenIdle, BACKGROUND_DEFERRED_LOAD_MS);

    if (sentinel && canObserveSentinel) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          loadDeferredSections();
          observer?.disconnect();
        },
        { rootMargin: DEFERRED_SECTION_ROOT_MARGIN },
      );
      observer.observe(sentinel);
    }

    return () => {
      window.clearTimeout(timerId);
      observer?.disconnect();
      if (idleHandle !== null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
    };
  }, [loadDeferredSections, shouldLoadDeferredSections]);

  return { sentinelRef, shouldLoadDeferredSections, loadDeferredSections };
}

function DeferredSectionsFallback() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12 lg:px-10" aria-hidden="true">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-44 rounded-[16px] border border-app-line bg-app-surface" />
        <div className="h-44 rounded-[16px] border border-app-line bg-app-surface" />
      </div>
    </div>
  );
}

function MindfulPlayerFallback({ onWarmLoad }: { onWarmLoad?: () => void }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink"
      onPointerDown={onWarmLoad}
      onPointerEnter={onWarmLoad}
      onTouchStart={onWarmLoad}
    >
      <Volume2 className="size-5" strokeWidth={1.8} />
    </span>
  );
}

function LandingMindfulPlayerSlot() {
  const [shouldLoad, setShouldLoad] = useState(false);
  const warmLoad = useCallback(() => setShouldLoad(true), []);

  useEffect(() => {
    if (shouldLoad || shouldAvoidBackgroundHydration()) return undefined;

    let idleHandle: number | null = null;
    const timerId = window.setTimeout(() => {
      if ("requestIdleCallback" in window) {
        idleHandle = window.requestIdleCallback(warmLoad, { timeout: 1_800 });
        return;
      }
      warmLoad();
    }, LANDING_WIDGET_DEFER_MS);

    return () => {
      window.clearTimeout(timerId);
      if (idleHandle !== null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
    };
  }, [shouldLoad, warmLoad]);

  if (!shouldLoad) {
    return <MindfulPlayerFallback onWarmLoad={warmLoad} />;
  }

  return (
    <Suspense fallback={<MindfulPlayerFallback />}>
      <MindfulPlayer />
    </Suspense>
  );
}

export function PublicVisitorView({
  isDemo,
  hasLocalData,
  onStart,
  onStartIntent,
  onAuthIntent,
  onSignIn,
  onSignUp,
}: PublicVisitorViewProps) {
  const { sentinelRef, shouldLoadDeferredSections, loadDeferredSections } = useLandingDeferredSections();
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);

  const handleDeferredScroll = useCallback(
    (id: "how" | "examples" | "why") => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "auto", block: "start" });
        return;
      }

      setPendingScrollId(id);
      loadDeferredSections();
    },
    [loadDeferredSections],
  );

  const handleDeferredSectionsReady = useCallback(() => {
    if (!pendingScrollId || typeof window === "undefined") return;

    window.requestAnimationFrame(() => {
      scrollToId(pendingScrollId);
      setPendingScrollId(null);
    });
  }, [pendingScrollId]);

  return (
    <div className="dof-landing">
      {/* Top public header (.pt) */}
      <header className="sticky top-0 z-50 border-b border-app-line bg-app-surface">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5 lg:h-[76px] lg:px-10">
          <button
            type="button"
            onClick={() => scrollToId("top")}
            aria-label="Về đầu trang Dear Our Future"
            className="flex min-w-0 shrink items-center rounded-[10px] py-1 text-left"
          >
            <BrandLogo compact className="gap-2 sm:gap-2.5 [&>span:last-child]:text-[15px] sm:[&>span:last-child]:text-[17px]" />
          </button>

          <nav aria-label="Điều hướng giới thiệu" className="hidden items-center gap-8 md:flex">
            <button
              type="button"
              onClick={() => handleDeferredScroll("how")}
              onFocus={loadDeferredSections}
              onPointerEnter={loadDeferredSections}
              className="text-[15px] font-medium text-app-ink transition-colors hover:text-app-accent"
            >
              Cách hoạt động
            </button>
            <a
              href="/billing/plan"
              className="text-[15px] font-medium text-app-ink transition-colors hover:text-app-accent"
            >
              Gói Plus
            </a>
            <a
              href="/help"
              className="text-[15px] font-medium text-app-ink transition-colors hover:text-app-accent"
            >
              Trợ giúp
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden md:inline-flex">
              <LandingMindfulPlayerSlot />
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSignIn}
              onFocus={onAuthIntent}
              onPointerDown={onAuthIntent}
              onPointerEnter={onAuthIntent}
              onTouchStart={onAuthIntent}
              className="px-2.5 text-[13px] text-app-accent border-app-line bg-app-surface hover:bg-app-bg-subtle sm:px-3.5 sm:text-[14px]"
            >
              Đăng nhập
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onStart}
              onFocus={onStartIntent}
              onPointerDown={onStartIntent}
              onPointerEnter={onStartIntent}
              onTouchStart={onStartIntent}
              className="px-3 text-[13px] sm:px-3.5 sm:text-[14px]"
            >
              Bắt đầu
            </Button>
          </div>
        </div>
      </header>

      <span id="top" />

      <div>
        {/* Hero section */}
        <section className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-9 lg:gap-8 lg:px-[120px] lg:pb-14 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-2 lg:gap-16">
            <div className="flex flex-col gap-[22px]">
              <h1 className="font-serif text-[40px] font-bold leading-[1.05] tracking-[-0.02em] text-app-ink lg:text-[62px]">
                Biến ước mơ thành kế hoạch 12 tuần
              </h1>
              <p className="max-w-[560px] text-[17px] leading-[1.5] text-app-ink-muted lg:text-[19px]">
                Chọn một mục tiêu. Mỗi sáng mở ra, bạn thấy đúng việc cần làm hôm nay để tới đích sau 12 tuần.
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  onClick={onStart}
                  onFocus={onStartIntent}
                  onPointerDown={onStartIntent}
                  onPointerEnter={onStartIntent}
                  onTouchStart={onStartIntent}
                >
                  Tạo kế hoạch miễn phí
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => handleDeferredScroll("examples")}
                  onFocus={loadDeferredSections}
                  onPointerEnter={loadDeferredSections}
                >
                  Xem một kế hoạch mẫu
                </Button>
              </div>
              <p className="text-[14px] text-app-ink-muted">
                {isDemo
                  ? "Mất khoảng 3 phút, chưa cần đăng ký."
                  : "Miễn phí. Mất khoảng 15 phút để có kế hoạch đầu tiên."}
              </p>
            </div>

            {/* Polaroid photo with lime tape */}
            <div className="relative px-1.5 pb-6 pt-3.5 lg:px-6 lg:pb-11 lg:pt-[18px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[42%] top-0 z-10 h-6 w-[84px] -rotate-3 bg-[#C6EE4F]/90 lg:h-8 lg:w-[116px]"
              />
              <div className="rotate-2 rounded-[6px] bg-white p-2.5 pb-3 shadow-[0_18px_40px_rgba(16,38,27,0.18)] lg:p-3.5 lg:pb-[18px]">
                <picture>
                  <source srcSet="/study_desk_hero.webp" type="image/webp" />
                  <img
                    src="/study_desk_hero.png"
                    alt="Một góc yên để bắt đầu chu kỳ mới"
                    width={960}
                    height={960}
                    loading="eager"
                    decoding="async"
                    className="block h-[226px] w-full rounded-[3px] object-cover object-[50%_60%] lg:h-[370px]"
                  />
                </picture>
                <p className="mt-2.5 text-[14px] font-medium text-[#10261B] lg:mt-3.5 lg:text-[16px]">
                  Một góc yên để bắt đầu chu kỳ mới
                </p>
              </div>
            </div>
          </div>

          {/* 12-week signature sample band */}
          <div className="flex flex-col gap-5 rounded-[20px] bg-[var(--app-band)] px-[18px] pb-[18px] pt-5 text-white lg:gap-6 lg:px-8 lg:pb-[26px] lg:pt-[30px]">
            <div>
              <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-white lg:text-[22px]">
                Ra mắt portfolio và nộp 20 đơn ứng tuyển
              </h2>
              <p className="mt-1 text-[15px] text-[#C4DACB]">Kế hoạch mẫu, đang ở tuần 4</p>
            </div>
            <TwelveWeekPath currentWeek={4} message="Xong một bước rồi. Mình giữ nhịp nhé." />
          </div>
        </section>

        {/* Local data restore notice (preserved feature for returning signed-out visitors) */}
        {hasLocalData ? (
          <section
            className="mx-auto max-w-[1440px] px-5 pb-8 lg:px-[120px]"
            aria-labelledby="dof-local-data-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-app-line bg-app-surface p-5">
              <div className="min-w-0 flex-1">
                <h2 id="dof-local-data-title" className="font-serif text-[18px] font-bold text-app-ink">
                  Có dữ liệu đã lưu trên thiết bị này
                </h2>
                <p className="mt-1 text-[14px] text-app-ink-muted">
                  Đăng nhập để kiểm tra, sao lưu và nhập dữ liệu này vào tài khoản. Chúng tôi không ghi đè dữ liệu tài
                  khoản nếu chưa có xác nhận của bạn.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button type="button" size="sm" onClick={onSignIn}>
                  Đăng nhập để khôi phục
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={onSignUp}>
                  Tạo tài khoản mới
                </Button>
              </div>
            </div>
          </section>
        ) : null}

        <div ref={sentinelRef} className="dof-deferred-sentinel" aria-hidden="true" />
        {shouldLoadDeferredSections ? (
          <Suspense fallback={<DeferredSectionsFallback />}>
            <PublicVisitorDeferredSections
              onStart={onStart}
              onStartIntent={onStartIntent}
              onReady={handleDeferredSectionsReady}
            />
          </Suspense>
        ) : null}
      </div>

      {shouldLoadDeferredSections ? (
        <Suspense fallback={null}>
          <PublicVisitorDeferredFooter />
        </Suspense>
      ) : null}
    </div>
  );
}
