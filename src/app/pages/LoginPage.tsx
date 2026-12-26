import { AlertCircle, Eye, EyeOff, Loader2, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { isDemoMode } from "@/app/utils/app-mode";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { applyRouteDocumentMetadata } from "../components/root-layout/routeMeta";
import { BrandLogo, MamArtwork } from "../components/shared/MascotArtwork";
import { TwelveWeekPath } from "../components/shared/TwelveWeekVisuals";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Toaster } from "../components/ui/sonner";
import { inputClass, labelClass } from "../features/auth/shared/formStyles";

type LoginMode = "signin" | "signup";

const SIGNUP_DOCUMENT_TITLE = "Tạo tài khoản – Dear Our Future";
const SIGNUP_DOCUMENT_DESCRIPTION = "Tạo tài khoản để lưu kế hoạch 12 tuần và đồng bộ giữa các thiết bị.";

function getInitialLoginMode(search: string): LoginMode {
  return new URLSearchParams(search).get("mode") === "signup" ? "signup" : "signin";
}

function normalizeRedirectPath(from: unknown): string | null {
  if (typeof from !== "string") return null;

  const value = from.trim();
  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") && !value.startsWith("/login")) {
    return value;
  }

  return null;
}

function buildLoginModeSearch(mode: LoginMode, currentSearch: string): string {
  const currentParams = new URLSearchParams(currentSearch);
  const safeNext = normalizeRedirectPath(currentParams.get("next"));
  const nextParams = new URLSearchParams();

  if (mode === "signup") {
    nextParams.set("mode", "signup");
  }
  if (safeNext) {
    nextParams.set("next", safeNext);
  }

  const search = nextParams.toString();
  return search ? `?${search}` : "";
}

function setMetaContent(selector: string, content: string): void {
  document.head.querySelector<HTMLMetaElement>(selector)?.setAttribute("content", content);
}

function applyLoginDocumentMetadata(pathname: string, mode: LoginMode): void {
  applyRouteDocumentMetadata(pathname);
  if (mode !== "signup" || typeof document === "undefined") return;

  document.title = SIGNUP_DOCUMENT_TITLE;
  setMetaContent('meta[name="description"]', SIGNUP_DOCUMENT_DESCRIPTION);
  setMetaContent('meta[property="og:title"]', SIGNUP_DOCUMENT_TITLE);
  setMetaContent('meta[property="og:description"]', SIGNUP_DOCUMENT_DESCRIPTION);
  setMetaContent('meta[name="twitter:title"]', SIGNUP_DOCUMENT_TITLE);
  setMetaContent('meta[name="twitter:description"]', SIGNUP_DOCUMENT_DESCRIPTION);
}

export function LoginPage() {
  const {
    user,
    userProfile,
    userProfileLoading,
    userProfileError,
    authLoading,
    error: authError,
    login,
    logout,
    refreshUserProfile,
    isConfigured,
  } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const stateRedirect = normalizeRedirectPath((location.state as Record<string, unknown> | null)?.from);
  const queryRedirect = normalizeRedirectPath(new URLSearchParams(location.search).get("next"));
  const hasExplicitRedirect = Boolean(stateRedirect ?? queryRedirect);
  const redirectTo = stateRedirect ?? queryRedirect ?? "/";

  useEffect(() => {
    if (authError) toast.error(authError);
  }, [authError]);

  const [mode, setMode] = useState<LoginMode>(() => getInitialLoginMode(location.search));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const forgotPasswordButtonRef = useRef<HTMLButtonElement | null>(null);
  const resetEmailInputRef = useRef<HTMLInputElement | null>(null);
  const resetBackButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMode(getInitialLoginMode(location.search));
  }, [location.search]);

  useEffect(() => {
    applyLoginDocumentMetadata(location.pathname, mode);
  }, [location.pathname, mode]);

  useEffect(() => {
    setShowPassword(false);
    if (mode !== "signup") {
      setConfirmPassword("");
      setShowConfirmPassword(false);
    }
  }, [mode]);

  useEffect(() => {
    if (!showResetPassword || resetSent) return;
    resetEmailInputRef.current?.focus();
  }, [resetSent, showResetPassword]);

  useEffect(() => {
    if (!showResetPassword || !resetSent) return;
    resetBackButtonRef.current?.focus();
  }, [resetSent, showResetPassword]);

  const passwordChecks = {
    hasMinimumLength: password.length >= 8,
    hasNumber: /\d/.test(password),
    matchesConfirmation: confirmPassword.length > 0 && confirmPassword === password,
  };
  const canSubmitSignup =
    mode !== "signup" ||
    (passwordChecks.hasMinimumLength && passwordChecks.hasNumber && passwordChecks.matchesConfirmation);
  const passwordRequirementItems = [
    { label: "Ít nhất 8 ký tự", passed: passwordChecks.hasMinimumLength },
    { label: "Có ít nhất 1 chữ số", passed: passwordChecks.hasNumber },
    { label: "Khớp với mật khẩu xác nhận", passed: passwordChecks.matchesConfirmation },
  ];
  const confirmPasswordError =
    mode === "signup" && confirmPassword.length > 0 && !passwordChecks.matchesConfirmation
      ? "Mật khẩu xác nhận chưa khớp."
      : null;
  const confirmPasswordDescriptionIds = [
    confirmPasswordError ? "login-confirm-password-error" : null,
    localError ?? authError ? "login-form-error" : null,
  ]
    .filter(Boolean)
    .join(" ");

  const handleGoogleLogin = useCallback(async () => {
    if (googleSubmitting || authLoading) return;

    setGoogleSubmitting(true);
    setLocalError(null);

    try {
      const credential = await login({ provider: "google" });
      if (!credential) {
        setLocalError("Đăng nhập Google chưa sẵn sàng. Kiểm tra lại cấu hình.");
        return;
      }

      toast.success("Đăng nhập Google thành công!");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Đăng nhập Google thất bại";
      const normalizedMessage = message.toLowerCase();
      if (normalizedMessage.includes("popup-closed") || normalizedMessage.includes("cancelled")) {
        return;
      }

      setLocalError(message);
    } finally {
      setGoogleSubmitting(false);
    }
  }, [authLoading, googleSubmitting, login]);

  // If already signed in, route based on profile state.
  if (!authLoading && user) {
    if (userProfile?.role === "admin") {
      return <Navigate to={redirectTo.startsWith("/admin/") ? redirectTo : "/admin/dashboard"} replace />;
    }

    const shouldWaitForDefaultProfileRoute =
      !hasExplicitRedirect && (userProfileLoading || (!userProfile && !userProfileError));

    if (shouldWaitForDefaultProfileRoute) {
      return (
        <LoginStatusCard
          icon={<Loader2 className="h-5 w-5 animate-spin text-[var(--app-ink-on-accent)]" />}
          title="Đang kiểm tra quyền truy cập"
          description="Đang tải hồ sơ tài khoản để chuyển bạn đến đúng khu vực."
        />
      );
    }

    if (userProfile) {
      return <Navigate to={redirectTo} replace />;
    }

    if (userProfileError) {
      return (
        <LoginStatusCard
          icon={<AlertCircle className="h-5 w-5 text-[var(--app-ink-on-accent)]" />}
          title="Không tải được hồ sơ"
          description={userProfileError}
          action={
            <>
              <Button type="button" className="gap-2" onClick={refreshUserProfile}>
                <RefreshCw className="h-4 w-4" />
                Thử lại
              </Button>
              <Button type="button" variant="outline" className="gap-2" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" />
                Đăng xuất
              </Button>
            </>
          }
        />
      );
    }

    return <Navigate to={redirectTo} replace />;
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetSubmitting(true);
    setResetError(null);
    if (isDemoMode()) {
      toast.info(
        "Demo đang chạy trên thiết bị này, chưa cần đặt lại mật khẩu. Trên phiên bản đầy đủ bạn sẽ nhận email đặt lại.",
      );
      setResetSent(true);
      setResetSubmitting(false);
      return;
    }
    try {
      const { resetPassword } = await import("@/lib/auth/firebase");
      await resetPassword(resetEmail.trim());
      setResetSent(true);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/user-not-found") {
        setResetError("Không tìm thấy tài khoản với email này.");
      } else if (code === "auth/invalid-email") {
        setResetError("Email không hợp lệ.");
      } else if (code === "auth/too-many-requests") {
        setResetError("Quá nhiều yêu cầu. Vui lòng thử lại sau.");
      } else {
        setResetError("Không gửi được email đặt lại mật khẩu. Vui lòng thử lại.");
      }
    } finally {
      setResetSubmitting(false);
    }
  }

  function openResetPassword() {
    setShowResetPassword(true);
    setResetEmail(email);
    setResetSent(false);
    setResetError(null);
  }

  function closeResetPassword() {
    setShowResetPassword(false);
    setResetSent(false);
    forgotPasswordButtonRef.current?.focus();
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmitSignup) return;

    setLocalError(null);
    setSubmitting(true);

    const result = await login({ provider: "email", email, password, mode });
    setSubmitting(false);

    if (result) {
      refreshUserProfile();
    }
  }

  if (!isConfigured) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-app-bg px-5">
        <div className="w-full max-w-md rounded-card border border-app-line bg-app-surface p-6">
          <Link to="/" aria-label="Quay về trang chủ" className="inline-flex">
            <BrandLogo />
          </Link>
          <h1 className="mt-5 font-serif text-[24px] font-bold tracking-[-0.02em] text-app-ink">
            Chưa cấu hình xác thực
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-app-ink-muted">
            Xác thực chưa được thiết lập trong môi trường này.
          </p>
          <Button className="mt-5 w-full" onClick={() => navigate("/", { replace: true })}>
            Quay về trang chủ
          </Button>
        </div>
        <Toaster />
      </div>
    );
  }

  const isSignIn = mode === "signin";
  const heroTitle = isSignIn ? "Kế hoạch 12 tuần đang chờ bạn" : "12 tuần tới, bạn muốn đi tới đâu?";
  const mascotSpeech = isSignIn
    ? "Mừng bạn quay lại. Mình bắt đầu nhẹ thôi."
    : "Chào bạn, mình là Mầm. Mình sẽ đi cùng bạn.";
  const formHeading = isSignIn ? "Chào bạn quay lại" : "Tạo tài khoản";
  const formDescription = isSignIn
    ? "Đăng nhập để tiếp tục kế hoạch của bạn."
    : "Lưu kế hoạch và mở được trên mọi thiết bị.";
  const displayError = localError ?? authError;
  const signInSearch = buildLoginModeSearch("signin", location.search);
  const signUpSearch = buildLoginModeSearch("signup", location.search);

  return (
    <div className="flex min-h-screen flex-col bg-app-bg lg:grid lg:min-h-screen lg:grid-cols-[min(45vw,640px)_1fr] lg:items-stretch">
      <a href="#login-main" className="skip-to-content">
        Bỏ qua điều hướng
      </a>

      {/* Left brand panel (Desktop >= 1024px) */}
      <aside
        aria-label="Giới thiệu Dear Our Future"
        className="hidden min-h-screen flex-col justify-between bg-[var(--app-band)] p-12 text-white lg:flex"
      >
        <Link
          to="/"
          aria-label="Quay về trang chủ"
          className="inline-flex w-fit items-center gap-2.5 rounded-[10px] py-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-[9px] bg-app-accent font-serif text-[18px] font-bold leading-none text-[var(--app-ink-on-accent)]"
          >
            D
          </span>
          <span className="font-serif text-[18px] font-bold tracking-[-0.015em] text-white">Dear Our Future</span>
        </Link>

        <div className="flex flex-col gap-7">
          <p
            aria-hidden="true"
            className="max-w-[460px] font-serif text-[44px] font-bold leading-tight tracking-[-0.03em] text-white"
          >
            {heroTitle}
          </p>
          <TwelveWeekPath currentWeek={isSignIn ? null : 1} message={mascotSpeech} />
        </div>

        <p className="text-[15px] leading-relaxed text-white/80">
          Dữ liệu được lưu trên thiết bị trước, rồi đồng bộ khi bạn đăng nhập.
        </p>
      </aside>

      {/* Right form column */}
      <main
        id="login-main"
        aria-label={isSignIn ? "Đăng nhập" : "Tạo tài khoản"}
        className="flex flex-1 flex-col items-center justify-start px-5 py-7 lg:justify-center lg:px-12 lg:py-12"
      >
        <div className="w-full max-w-[420px] space-y-5">
          {/* Mobile top header + Mầm greeting */}
          <div className="space-y-4 lg:hidden">
            <Link
              to="/"
              aria-label="Quay về trang chủ"
              className="inline-flex items-center rounded-[10px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            >
              <BrandLogo />
            </Link>
            <div className="flex items-center gap-3">
              <MamArtwork width={56} className="shrink-0" />
              <div className="rounded-card rounded-bl-[4px] border border-app-line bg-app-surface px-3.5 py-2.5 text-[14px] font-medium leading-snug text-app-ink">
                {mascotSpeech}
              </div>
            </div>
          </div>

          {/* Heading */}
          <div>
            <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-app-ink lg:text-[36px]">
              {formHeading}
            </h1>
            <p className="mt-1.5 text-[16px] leading-relaxed text-app-ink-muted">{formDescription}</p>
          </div>

          {/* Google sign-in */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleSubmitting || authLoading}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 text-[15px] font-semibold text-app-ink transition-colors hover:border-app-line-strong hover:bg-app-bg-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            aria-label="Tiếp tục với Google"
          >
            {googleSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <svg className="size-[18px]" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            )}
            <span>{googleSubmitting ? "Đang mở Google..." : "Tiếp tục với Google"}</span>
          </button>

          <p className="text-center text-[14px] text-app-ink-muted">hoặc dùng email</p>

          {/* Error banner */}
          {displayError ? (
            <div
              id="login-form-error"
              role="alert"
              className="flex items-start gap-2.5 rounded-card border border-[color:var(--color-danger-border)] bg-[color:var(--color-danger-bg)] px-4 py-3 text-[14px] leading-relaxed text-[color:var(--color-danger-fg)]"
            >
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p>{displayError}</p>
            </div>
          ) : null}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <Label htmlFor="login-email" className={labelClass}>
                Email
              </Label>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="ban@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting || authLoading}
                className={`${inputClass} h-12 rounded-[var(--app-radius-control)] px-3.5 text-[15px] shadow-none`}
                required
                aria-required="true"
                aria-invalid={displayError ? true : undefined}
                aria-describedby={displayError ? "login-form-error" : undefined}
              />
            </div>

            {/* Password */}
            <div>
              <Label htmlFor="login-password" className={labelClass}>
                Mật khẩu
              </Label>
              <div className="relative">
                <Input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignIn ? "current-password" : "new-password"}
                  placeholder={isSignIn ? "Nhập mật khẩu" : "Tạo mật khẩu"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting || authLoading}
                  className={`${inputClass} h-12 rounded-[var(--app-radius-control)] px-3.5 pr-12 text-[15px] shadow-none`}
                  required
                  aria-required="true"
                  aria-invalid={displayError ? true : undefined}
                  aria-describedby={displayError ? "login-form-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-1.5 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-[8px] text-app-ink-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  disabled={submitting || authLoading}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                </button>
              </div>
              {!isSignIn ? (
                <p className="mt-1.5 text-[13px] text-app-ink-muted">Ít nhất 8 ký tự, có 1 chữ số.</p>
              ) : null}
            </div>

            {/* Forgot password link (signin only) */}
            {isSignIn ? (
              <div className="-mt-1 text-right">
                <button
                  ref={forgotPasswordButtonRef}
                  type="button"
                  onClick={openResetPassword}
                  className="text-[14px] font-semibold text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                >
                  Quên mật khẩu?
                </button>
              </div>
            ) : null}

            {/* Signup: Confirm password + live checks */}
            {!isSignIn ? (
              <div>
                <Label htmlFor="login-confirm-password" className={labelClass}>
                  Xác nhận mật khẩu
                </Label>
                <div className="relative">
                  <Input
                    id="login-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={submitting || authLoading}
                    className={`${inputClass} h-12 rounded-[var(--app-radius-control)] px-3.5 pr-12 text-[15px] shadow-none`}
                    required
                    aria-required="true"
                    aria-invalid={confirmPasswordError || displayError ? true : undefined}
                    aria-describedby={confirmPasswordDescriptionIds || undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((current) => !current)}
                    className="absolute right-1.5 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-[8px] text-app-ink-muted hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    disabled={submitting || authLoading}
                    aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                  >
                    {showConfirmPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                  </button>
                </div>
                {confirmPasswordError ? (
                  <p id="login-confirm-password-error" className="mt-1 text-[13px] text-[color:var(--color-danger-fg)]">
                    {confirmPasswordError}
                  </p>
                ) : null}
                <div className="mt-2.5 space-y-1.5" aria-live="polite">
                  {passwordRequirementItems.map((item) => (
                    <div
                      key={item.label}
                      className={`flex items-center gap-2 text-[13px] ${
                        item.passed ? "text-app-status-success" : "text-app-ink-muted"
                      }`}
                    >
                      <span
                        className={`size-2 rounded-full ${
                          item.passed ? "bg-app-status-success" : "border border-app-line bg-transparent"
                        }`}
                      />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Primary submit button */}
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={submitting || authLoading || !email || !password || !canSubmitSignup}
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Đang xử lý...
                </span>
              ) : isSignIn ? (
                "Đăng nhập"
              ) : (
                "Tạo tài khoản"
              )}
            </Button>

            {/* Signup legal notice */}
            {!isSignIn ? (
              <p className="text-[14px] leading-relaxed text-app-ink-muted">
                Khi tạo tài khoản, bạn đồng ý với{" "}
                <Link to="/terms" className="font-semibold text-app-accent hover:underline">
                  Điều khoản
                </Link>{" "}
                và{" "}
                <Link to="/privacy" className="font-semibold text-app-accent hover:underline">
                  Chính sách bảo mật
                </Link>
                .
              </p>
            ) : null}
          </form>

          {/* Reset password inline card */}
          {showResetPassword ? (
            <div className="rounded-card border border-app-line bg-app-surface p-5">
              {resetSent ? (
                <div role="status" aria-live="polite" className="text-center">
                  <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-app-accent-soft text-app-accent">
                    <ShieldCheck className="size-5" />
                  </div>
                  <p className="text-[15px] font-semibold text-app-ink">Đã gửi email đặt lại mật khẩu</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-app-ink-soft">
                    Kiểm tra hộp thư <strong>{resetEmail}</strong> và làm theo hướng dẫn. Nếu không thấy, hãy kiểm tra
                    thư mục spam.
                  </p>
                  <Button
                    ref={resetBackButtonRef}
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={closeResetPassword}
                  >
                    Quay lại đăng nhập
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <h2 className="font-serif text-[18px] font-semibold text-app-ink">Quên mật khẩu?</h2>
                    <p className="mt-1 text-[14px] text-app-ink-muted">
                      Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="reset-email" className={labelClass}>
                      Email
                    </Label>
                    <Input
                      ref={resetEmailInputRef}
                      id="reset-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="ban@example.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      disabled={resetSubmitting}
                      className={`${inputClass} h-12 rounded-[var(--app-radius-control)] px-3.5 text-[15px] shadow-none`}
                      required
                    />
                  </div>
                  {resetError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-card border border-[color:var(--color-danger-border)] bg-[color:var(--color-danger-bg)] p-3 text-[14px] text-[color:var(--color-danger-fg)]"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <p>{resetError}</p>
                    </div>
                  ) : null}
                  <div className="flex gap-2">
                    <Button type="submit" disabled={resetSubmitting || !resetEmail.trim()}>
                      {resetSubmitting ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 className="size-4 animate-spin" />
                          Đang gửi...
                        </span>
                      ) : (
                        "Gửi liên kết"
                      )}
                    </Button>
                    <Button type="button" variant="outline" onClick={closeResetPassword}>
                      Đóng
                    </Button>
                  </div>
                </form>
              )}
            </div>
          ) : null}

          {/* Bottom mode switch link */}
          <p className="text-center text-[15px] text-app-ink">
            {isSignIn ? (
              <>
                Chưa có tài khoản?{" "}
                <Link
                  to={{ pathname: "/login", search: signUpSearch }}
                  className="font-semibold text-app-accent hover:underline"
                >
                  Tạo tài khoản
                </Link>
              </>
            ) : (
              <>
                Đã có tài khoản?{" "}
                <Link
                  to={{ pathname: "/login", search: signInSearch }}
                  className="font-semibold text-app-accent hover:underline"
                >
                  Đăng nhập
                </Link>
              </>
            )}
          </p>

          <p className="text-center text-[13px] leading-relaxed text-app-ink-muted">
            Nếu trước đây bạn đăng nhập bằng Google, hãy dùng nút ở trên thay vì email và mật khẩu.
          </p>
        </div>
      </main>

      <Toaster />
    </div>
  );
}

function LoginStatusCard({
  action,
  description,
  icon,
  title,
}: {
  action?: React.ReactNode;
  description: string;
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-app-bg px-5">
      <div className="w-full max-w-md rounded-card border border-app-line bg-app-surface p-6 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-[var(--app-radius-control)] bg-app-accent text-[var(--app-ink-on-accent)]">
          {icon}
        </div>
        <h1 className="mt-4 font-serif text-[22px] font-bold tracking-[-0.02em] text-app-ink">{title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-app-ink-soft">{description}</p>
        {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
      </div>
      <Toaster />
    </div>
  );
}
