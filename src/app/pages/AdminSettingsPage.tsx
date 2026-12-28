import {
  AlertTriangle,
  Bell,
  CreditCard,
  KeyRound,
  LifeBuoy,
  Loader2,
  Mail,
  RefreshCw,
  Server,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { adminGetOverview } from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import {
  ADMIN_LOAD_TIMEOUT_MS,
  formatDate,
  formatProviderName,
  getErrorMessage,
  withTimeout,
} from "../components/admin/utils";
import { Button } from "../components/ui/button";

const DEFAULT_SUPPORT_EMAIL = "support@dearourfuture.com";

function formatBillingModeLabel(mode: string): string {
  const normalized = mode.trim().toLowerCase();
  if (normalized === "api_contract") return "Cổng thanh toán trực tuyến";
  if (normalized === "mock_provider") return "Thanh toán thử";
  if (normalized === "local_test") return "Kiểm thử nội bộ";
  return mode.trim() || "Chưa đặt chế độ thanh toán";
}

function StatusRow({
  icon,
  title,
  subtitle,
  badge,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  badge: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3.5 px-4 py-4 sm:flex-nowrap sm:px-5">
      <span className="shrink-0 text-app-accent" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-app-ink">{title}</p>
        <p className="mt-0.5 break-words text-sm text-app-ink-muted">{subtitle}</p>
      </div>
      <div className="shrink-0">{badge}</div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";

  const [emailStatus, setEmailStatus] = useState<{
    configured: boolean;
    provider: string;
    reason?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await withTimeout(
        adminGetOverview(),
        ADMIN_LOAD_TIMEOUT_MS,
        "Quá thời gian tải.",
      );
      setEmailStatus(overview.email);
      setGeneratedAt(overview.generatedAt);
    } catch (err) {
      setError(getErrorMessage(err, "Không thể tải cấu hình hệ thống."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || userProfileLoading) return;
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    void load();
  }, [authLoading, isAdmin, load, user, userProfileLoading]);

  const supportEmail = import.meta.env.VITE_BILLING_SUPPORT_EMAIL || "";
  const billingMode = import.meta.env.VITE_BILLING_MODE || "";
  const appMode = import.meta.env.VITE_APP_MODE || "";
  const hasFirebaseKey = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "Cùng tên miền (relative)";

  return (
    <div className="max-w-[856px] space-y-6">
      <AdminPageHeader
        title="Tình trạng hệ thống"
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:w-auto"
            disabled={loading}
            onClick={() => void load()}
          >
            {loading ? (
              <Loader2
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Tải lại
          </Button>
        }
      />

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={error}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {!supportEmail ? (
        <div className="flex items-start gap-3 rounded-xl bg-[var(--app-status-warning-soft)] px-4 py-3.5 text-[15px] text-app-ink">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-app-status-warning"
            aria-hidden="true"
          />
          <p>
            <strong>Chưa đặt email hỗ trợ riêng.</strong> Khách hiện đang thấy địa chỉ mặc định{" "}
            <span className="font-medium">{DEFAULT_SUPPORT_EMAIL}</span> trên các trang gói và thanh
            toán.
          </p>
        </div>
      ) : null}

      <div className="space-y-4">
        <AdminDataPanel title="Dịch vụ gửi email" visuallyHiddenTitle busy={loading}>
          {loading && !emailStatus ? (
            <div className="space-y-2 p-5">
              <div className="h-4 w-32 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
              <div className="h-4 w-48 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
            </div>
          ) : emailStatus ? (
            <StatusRow
              icon={<Mail className="h-5 w-5" />}
              title="Gửi email"
              subtitle={
                emailStatus.reason
                  ? `${formatProviderName(emailStatus.provider)} · ${emailStatus.reason}`
                  : formatProviderName(emailStatus.provider)
              }
              badge={
                <AdminStatusBadge tone={emailStatus.configured ? "completed" : "failed"}>
                  {emailStatus.configured ? "Đã cấu hình" : "Chưa cấu hình"}
                </AdminStatusBadge>
              }
            />
          ) : (
            <StatusRow
              icon={<Mail className="h-5 w-5" />}
              title="Gửi email"
              subtitle="Không có dữ liệu từ máy chủ"
              badge={<AdminStatusBadge tone="neutral">Chưa có dữ liệu</AdminStatusBadge>}
            />
          )}
        </AdminDataPanel>

        <AdminDataPanel title="Cổng thanh toán" visuallyHiddenTitle>
          <div className="divide-y divide-app-line">
            <StatusRow
              icon={<CreditCard className="h-5 w-5" />}
              title="Thanh toán"
              subtitle={`${formatBillingModeLabel(billingMode)} · ${appMode === "real" ? "Chế độ thật" : "Chế độ thử"}`}
              badge={
                <AdminStatusBadge tone={billingMode ? "completed" : "pending"}>
                  {billingMode ? "Đã cấu hình" : "Chưa có"}
                </AdminStatusBadge>
              }
            />
            <StatusRow
              icon={<LifeBuoy className="h-5 w-5" />}
              title="Email hỗ trợ"
              subtitle={
                supportEmail ||
                `Đặt biến môi trường VITE_BILLING_SUPPORT_EMAIL lúc build web (đang dùng mặc định ${DEFAULT_SUPPORT_EMAIL})`
              }
              badge={
                <AdminStatusBadge tone={supportEmail ? "completed" : "pending"}>
                  {supportEmail ? "Đã cấu hình" : "Mặc định"}
                </AdminStatusBadge>
              }
            />
          </div>
        </AdminDataPanel>

        <AdminDataPanel title="Thông tin ứng dụng" visuallyHiddenTitle>
          <div className="divide-y divide-app-line">
            <StatusRow
              icon={<KeyRound className="h-5 w-5" />}
              title="Đăng nhập"
              subtitle="Firebase"
              badge={
                <AdminStatusBadge tone={hasFirebaseKey ? "completed" : "failed"}>
                  {hasFirebaseKey ? "Đã cấu hình" : "Chưa cấu hình"}
                </AdminStatusBadge>
              }
            />
            <StatusRow
              icon={<Server className="h-5 w-5" />}
              title="Máy chủ API"
              subtitle={
                generatedAt
                  ? `${apiBaseUrl} · Kiểm tra lúc ${formatDate(generatedAt)}`
                  : `${apiBaseUrl} · Chưa có thời điểm kiểm tra`
              }
              badge={
                <AdminStatusBadge tone={generatedAt ? "completed" : "neutral"}>
                  {generatedAt ? "Đã phản hồi" : "Chưa có dữ liệu"}
                </AdminStatusBadge>
              }
            />
          </div>
        </AdminDataPanel>

        <AdminDataPanel title="Nhắc hạn tự động" visuallyHiddenTitle>
          <StatusRow
            icon={<Bell className="h-5 w-5" />}
            title="Nhắc hạn Plus"
            subtitle="Email nhắc hạn được gửi thủ công từ trang Tổng quan. Chưa có lịch gửi tự động."
            badge={<AdminStatusBadge tone="neutral">Thủ công</AdminStatusBadge>}
          />
        </AdminDataPanel>
      </div>
    </div>
  );
}

export default AdminSettingsPage;
