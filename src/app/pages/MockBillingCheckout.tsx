import { ArrowLeft, Check, FlaskConical, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { Button } from "../components/ui/button";
import { getAppMode } from "../utils/app-mode";
import { PLUS_MONTHLY_PRICE_VND, PLUS_PRICE_CYCLE_LABEL } from "../utils/billing-pricing";
import {
  cancelMockCheckoutSession,
  completeMockCheckoutSession,
  getBillingProviderStatus,
  getMockCheckoutSession,
  resolveAppReturnPath,
} from "../utils/production";
import { getPlanDefinition, getPlanLabel } from "../utils/twelve-week-premium";

function formatCompactVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

export function MockBillingCheckout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const appMode = getAppMode();
  const billingProviderMode = getBillingProviderStatus().mode;
  const sessionId = searchParams.get("session") ?? "";
  const session = useMemo(() => getMockCheckoutSession(sessionId), [sessionId]);

  if (appMode !== "demo" || billingProviderMode !== "mock_provider") {
    return <Navigate to="/billing/confirm" replace />;
  }

  const returnPath = resolveAppReturnPath(session?.returnUrl);

  const handleCancel = () => {
    if (sessionId) {
      cancelMockCheckoutSession(sessionId);
    }
    navigate(returnPath);
  };

  const handleConfirm = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const result = completeMockCheckoutSession(sessionId);
      const resolvedReturnPath = resolveAppReturnPath(session?.returnUrl ?? result.returnUrl);

      if (!result.ok) {
        toast.error(result.message);
        navigate(resolvedReturnPath);
        return;
      }

      toast.success(result.message);
      navigate(resolvedReturnPath);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
        <div className="max-w-[680px] space-y-5">
          <Link
            to="/billing/plan"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Gói và thanh toán
          </Link>

          <div className="rounded-card border border-app-line bg-app-surface p-6 space-y-4">
            <h1 className="font-serif text-[24px] font-bold text-app-ink">Phiên thanh toán thử này không còn hợp lệ</h1>
            <p className="text-[15px] leading-relaxed text-app-ink-muted">
              Có thể bạn đã hoàn tất, hủy phiên này trước đó, hoặc tab đã mở quá lâu.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button
                type="button"
                onClick={() => navigate("/billing/plan")}
                className="min-h-11 bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              >
                Quay về trang gói
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate("/")} className="min-h-11 px-5">
                Về Trang chính
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const plan = getPlanDefinition(session.planCode);

  return (
    <div className="mx-auto w-full max-w-[1192px] px-5 pb-16 pt-5 lg:px-12 lg:pt-8">
      <div className="max-w-[680px] space-y-5">
        <div className="space-y-2">
          <Link
            to="/billing/plan"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-app-ink-muted transition-colors hover:text-app-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Gói và thanh toán
          </Link>
          <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
            Mở Plus bản dùng thử
          </h1>
        </div>

        <div className="flex items-start gap-3 rounded-control border border-app-status-warning/40 bg-[var(--app-status-warning-soft)] px-4 py-3.5 text-[14px] leading-relaxed text-app-ink">
          <FlaskConical className="mt-0.5 size-5 shrink-0 text-app-status-warning" aria-hidden="true" />
          <span>
            <strong>Đây là thanh toán thử (bản demo).</strong> Không có khoản tiền nào được thu và không trừ tiền thật.
          </span>
        </div>

        <section className="rounded-card border border-app-line bg-app-surface p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-[22px] font-bold text-app-ink">
              {getPlanLabel(session.planCode)} theo {PLUS_PRICE_CYCLE_LABEL}
            </h2>
            <span className="text-[18px] font-bold tabular-nums text-app-ink">
              {formatCompactVnd(PLUS_MONTHLY_PRICE_VND)}
            </span>
          </div>

          <ul className="space-y-3">
            {plan.highlights.map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-[15px] leading-snug text-app-ink">
                <Check className="mt-0.5 size-5 shrink-0 text-app-accent" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
          <Button
            type="button"
            size="lg"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="min-h-12 bg-app-accent px-6 text-[15px] font-semibold text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
          >
            {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {isSubmitting ? "Đang mở..." : "Mở Plus"}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={handleCancel}
            disabled={isSubmitting}
            className="min-h-12 px-6 text-[15px]"
          >
            Hủy
          </Button>
        </div>
      </div>
    </div>
  );
}
