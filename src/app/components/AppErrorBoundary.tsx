import { type ComponentType, type LazyExoticComponent, lazy, Suspense, useEffect } from "react";
import { isRouteErrorResponse, Link, useNavigate, useRouteError } from "react-router";

import { captureFrontendException } from "@/lib/monitoring/sentry";
import { BrandLogo, MamArtwork } from "./shared/MascotArtwork";

type DeferredIconProps = {
  className?: string;
};

type DeferredIconComponent = LazyExoticComponent<ComponentType<DeferredIconProps>>;

const HomeIcon = lazy(async (): Promise<{ default: ComponentType<DeferredIconProps> }> => {
  const { Home } = await import("lucide-react");
  return {
    default: ({ className }) => <Home aria-hidden="true" className={className} />,
  };
});

const RefreshCwIcon = lazy(async (): Promise<{ default: ComponentType<DeferredIconProps> }> => {
  const { RefreshCw } = await import("lucide-react");
  return {
    default: ({ className }) => <RefreshCw aria-hidden="true" className={className} />,
  };
});

function DeferredIcon({ icon: Icon, className }: { icon: DeferredIconComponent; className: string }) {
  return (
    <Suspense fallback={<span aria-hidden="true" className={`inline-block ${className}`} />}>
      <Icon className={className} />
    </Suspense>
  );
}

function getErrorMessage(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      return "Đường dẫn có thể đã đổi hoặc gõ thiếu. Kế hoạch của bạn vẫn còn nguyên.";
    }

    if (error.status === 401) {
      return "Bạn cần đăng nhập lại để tiếp tục. Nếu vừa đăng nhập, hãy tải lại trang.";
    }

    if (error.status === 403) {
      return "Tài khoản này chưa có quyền truy cập trang này. Hãy quay về Trang chính để tiếp tục.";
    }

    if (error.status >= 500) {
      return "Trang đang gặp sự cố tạm thời. Hãy tải lại trang hoặc quay về Trang chính; lỗi đã được ghi nhận để xử lý.";
    }

    return "Yêu cầu này chưa thể hoàn tất. Hãy kiểm tra lại thao tác hoặc quay về Trang chính để tiếp tục.";
  }

  return "Trang đang gặp sự cố tạm thời. Hãy tải lại trang hoặc quay về Trang chính để tiếp tục.";
}

function getErrorCode(error: unknown): string | null {
  if (isRouteErrorResponse(error)) return String(error.status);
  return null;
}

export function AppErrorBoundary() {
  const navigate = useNavigate();
  const error = useRouteError();
  const errorCode = getErrorCode(error);
  const errorMessage = getErrorMessage(error);
  const isNotFound = errorCode === "404";

  useEffect(() => {
    if (isRouteErrorResponse(error) && error.status < 500) return;

    captureFrontendException(error, {
      boundary: "AppErrorBoundary",
      routeErrorCode: errorCode,
      pathname: window.location.pathname,
    });
  }, [error, errorCode]);

  return (
    <div className="flex min-h-screen flex-col bg-app-bg">
      {/* Top public bar */}
      <header className="flex h-16 items-center justify-between gap-2 border-b border-app-line bg-app-surface px-4 sm:px-5 lg:h-[76px] lg:px-12">
        <Link
          to="/"
          aria-label="Về trang chủ Dear Our Future"
          className="inline-flex shrink-0 items-center rounded-[10px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          <BrandLogo compact />
        </Link>

        <nav className="hidden items-center gap-7 text-[15px] font-semibold text-app-ink-soft lg:flex" aria-label="Điều hướng nhanh">
          <Link to="/" className="transition-colors hover:text-app-ink">
            Cách hoạt động
          </Link>
          <Link to="/billing/plan" className="transition-colors hover:text-app-ink">
            Gói Plus
          </Link>
          <Link to="/help" className="transition-colors hover:text-app-ink">
            Trợ giúp
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to="/login"
            className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-2.5 text-[13px] font-semibold text-app-accent transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:px-3.5 sm:text-[14px]"
          >
            Đăng nhập
          </Link>
          <Link
            to="/login?mode=signup"
            className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--app-radius-control)] bg-app-accent px-3 text-[13px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 sm:px-4 sm:text-[14px]"
          >
            Bắt đầu
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1192px] flex-1 flex-col justify-center px-5 py-12 lg:px-28">
        <div className="max-w-[620px] space-y-6">
          {/* Signature 12-week bar with Mầm standing over missing block 9 */}
          <div className="w-full" aria-hidden="true">
            <div className="flex items-end">
              <div style={{ flex: "8.5 1 0" }} />
              <div className="flex w-0 justify-center">
                <MamArtwork width={72} className="shrink-0 sm:w-[84px]" />
              </div>
              <div style={{ flex: "3.5 1 0" }} />
            </div>
            <div className="mt-1 grid grid-cols-12 gap-1.5 sm:gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((weekNum) => (
                <div
                  key={`err-wk-${weekNum}`}
                  className={
                    weekNum === 9
                      ? "h-12 rounded-[10px] border-2 border-dashed border-app-ink-muted bg-transparent sm:h-16"
                      : "h-12 rounded-[10px] bg-app-accent-soft sm:h-16"
                  }
                />
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {errorCode ? (
              <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-app-ink-muted">
                Lỗi {errorCode}
              </p>
            ) : null}
            <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[40px]">
              {isNotFound ? "Không tìm thấy trang này" : "Trang này vừa gặp sự cố"}
            </h1>
            <p className="text-[16px] leading-relaxed text-app-ink-muted">{errorMessage}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[var(--app-radius-control)] bg-app-accent px-5 text-[15px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              onClick={() => navigate("/")}
            >
              <DeferredIcon icon={HomeIcon} className="size-[18px]" />
              Về Trang chính
            </button>
            <button
              type="button"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-5 text-[15px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              onClick={() => window.location.reload()}
            >
              <DeferredIcon icon={RefreshCwIcon} className="size-[18px]" />
              Tải lại trang
            </button>
          </div>

          {import.meta.env.DEV && error instanceof Error ? (
            <div className="rounded-card border border-app-line bg-app-surface p-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-app-ink-muted">Chi tiết dev</p>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[12px] leading-6 text-app-ink-soft">
                {error.stack || error.message}
              </pre>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
