import {
  ClipboardList,
  CreditCard,
  Loader2,
  Mail,
  RefreshCw,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  type AdminOverview,
  type AdminPaymentOrderSummary,
  type AdminReminderRunResult,
  type AdminUserSummary,
  adminGetOverview,
  adminSendExpiringBillingReminders,
} from "@/services/adminService";
import { type ApiOrder, adminGetOrders } from "@/services/orderService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
} from "../components/admin/statusMappings";
import { adminSurface } from "../components/admin/tokens";
import {
  ADMIN_LOAD_TIMEOUT_MS,
  formatDate,
  formatVnd,
  getErrorMessage,
  withTimeout,
} from "../components/admin/utils";
import { isRealMode } from "../utils/app-mode";
import { Button } from "../components/ui/button";

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${millions.toLocaleString("vi-VN", {
      minimumFractionDigits: millions >= 100 ? 0 : 1,
      maximumFractionDigits: 2,
    })} tr`;
  }
  return formatVnd(value);
}

function formatVietnameseWeekdayDate(iso?: string): string {
  try {
    const date = iso ? new Date(iso) : new Date();
    const formatted = new Intl.DateTimeFormat("vi-VN", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(date);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return "Tổng quan vận hành";
  }
}

function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải tổng quan quản trị"
      className="space-y-6"
    >
      <span className="sr-only">Đang tải tổng quan quản trị</span>
      <div className={`${adminSurface.card} divide-y divide-app-line`}>
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="flex items-center gap-3.5">
              <div className="h-6 w-6 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
              <div className="space-y-1.5">
                <div className="h-4 w-44 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                <div className="h-3 w-32 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
              </div>
            </div>
            <div className="h-9 w-20 animate-pulse rounded-[10px] bg-app-accent-soft motion-reduce:animate-none" />
          </div>
        ))}
      </div>
      <div className={`${adminSurface.card} grid grid-cols-2 lg:grid-cols-4`}>
        {[0, 1, 2, 3].map((cell) => (
          <div key={cell} className="space-y-2 border-t border-app-line p-5 first:border-t-0 lg:border-l lg:border-t-0 lg:first:border-l-0">
            <div className="h-7 w-24 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
            <div className="h-4 w-28 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
            <div className="h-3 w-32 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}

function RecentPaymentList({
  payments,
}: {
  payments: AdminPaymentOrderSummary[];
}) {
  if (payments.length === 0) {
    return (
      <p className="px-5 py-6 text-center text-sm text-app-ink-muted">
        Chưa có giao dịch thanh toán tự động.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-app-line">
      {payments.slice(0, 5).map((payment) => (
        <li
          key={payment.orderId}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-app-bg-subtle/40 motion-reduce:transition-none sm:px-5"
        >
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-app-ink">
              {payment.user?.displayName || payment.user?.email || payment.orderId}
            </p>
            <p className="mt-0.5 text-sm text-app-ink-muted">
              {formatVnd(payment.amount)} · {formatDate(payment.completedAt ?? payment.createdAt)}
            </p>
          </div>
          <AdminStatusBadge tone={PAYMENT_STATUS_TONES[payment.status]}>
            {PAYMENT_STATUS_LABELS[payment.status]}
          </AdminStatusBadge>
        </li>
      ))}
    </ul>
  );
}

function RecentUserList({ users }: { users: AdminUserSummary[] }) {
  if (users.length === 0) {
    return (
      <p className="px-5 py-6 text-center text-sm text-app-ink-muted">
        Chưa có người dùng mới.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-app-line">
      {users.slice(0, 5).map((user) => (
        <li
          key={user.firebaseUid}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-app-bg-subtle/40 motion-reduce:transition-none sm:px-5"
        >
          <div className="min-w-0">
            <Link
              to={`/admin/users/${user.firebaseUid}`}
              className="block truncate text-[15px] font-semibold text-app-ink transition-colors hover:text-app-accent motion-reduce:transition-none"
            >
              {user.displayName || user.email}
            </Link>
            <p className="mt-0.5 truncate text-sm text-app-ink-muted">
              {user.createdAt ? formatDate(user.createdAt) : user.email}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {user.role === "admin" ? (
              <AdminStatusBadge tone="confirmed">Quản trị</AdminStatusBadge>
            ) : null}
            <AdminStatusBadge tone={user.subscription ? "completed" : "neutral"}>
              {user.subscription ? "Plus" : "Miễn phí"}
            </AdminStatusBadge>
          </div>
        </li>
      ))}
    </ul>
  );
}

function RecentOrdersPreview({
  orders,
  onSeeAll,
}: {
  orders: ApiOrder[];
  onSeeAll: () => void;
}) {
  return (
    <AdminDataPanel
      title="Đơn in mới nhất"
      actions={
        <button
          type="button"
          className="text-sm font-semibold text-app-accent transition-colors hover:underline motion-reduce:transition-none"
          onClick={onSeeAll}
        >
          Xem tất cả
        </button>
      }
    >
      {orders.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-app-ink-muted">
          Chưa có đơn kit nào.
        </p>
      ) : (
        <ul className="divide-y divide-app-line">
          {orders.slice(0, 5).map((order) => (
            <li
              key={order.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-app-bg-subtle/40 motion-reduce:transition-none sm:px-5"
            >
              <div className="min-w-0">
                <Link
                  to={`/admin/orders/${order.id}`}
                  className="block truncate text-[15px] font-semibold text-app-ink transition-colors hover:text-app-accent motion-reduce:transition-none"
                >
                  {order.fullName}
                </Link>
                <p className="mt-0.5 truncate text-sm text-app-ink-muted">
                  {order.email} · {formatDate(order.createdAt)}
                </p>
              </div>
              <AdminStatusBadge tone={ORDER_STATUS_TONES[order.status]}>
                {ORDER_STATUS_LABELS[order.status]}
              </AdminStatusBadge>
            </li>
          ))}
        </ul>
      )}
    </AdminDataPanel>
  );
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reminderLoading, setReminderLoading] = useState(false);
  const [reminderResult, setReminderResult] = useState<AdminReminderRunResult | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewData, orderData] = await withTimeout(
        Promise.all([
          adminGetOverview(),
          adminGetOrders({ operationalScope: "real", page: 1, limit: 12 }),
        ]),
        ADMIN_LOAD_TIMEOUT_MS,
        "Máy chủ quản trị phản hồi quá lâu. Render có thể đang cold start; hãy thử lại sau vài giây.",
      );
      setOverview(overviewData);
      setOrders(orderData.items);
    } catch (err) {
      setError(getErrorMessage(err, "Không thể tải dữ liệu quản trị."));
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
    void loadData();
  }, [authLoading, isAdmin, loadData, user, userProfileLoading]);

  const handleReminderRun = async () => {
    setReminderError(null);
    setReminderLoading(true);
    try {
      const result = await adminSendExpiringBillingReminders({ daysAhead: 7 });
      setReminderResult(result);
      if (!result.configured) {
        toast.info(`Email chưa cấu hình: ${result.email.reason ?? result.email.provider}`);
        return;
      }
      toast.success(
        `Đã gửi ${result.sent} lời nhắc, bỏ qua ${result.duplicate + result.skipped}.`,
      );
      void loadData();
    } catch (err) {
      setReminderError(getErrorMessage(err, "Không thể gửi lời nhắc lúc này."));
    } finally {
      setReminderLoading(false);
    }
  };

  const summary = overview?.summary;
  const emailConfigured = overview?.email.configured ?? false;
  const expiringCount = summary?.expiringSoonSubscriptions ?? 0;
  const pendingOrdersCount = orders.filter((order) => order.status === "pending").length;
  const latestPendingPayment = overview?.recentPayments.find((item) => item.status === "pending");
  const plusSharePercent =
    summary && summary.totalUsers > 0
      ? Math.round((summary.activePlusSubscriptions / summary.totalUsers) * 100)
      : 0;
  const last30SharePercent =
    summary && summary.revenueTotalVnd > 0
      ? Math.min(100, Math.round((summary.revenueLast30DaysVnd / summary.revenueTotalVnd) * 100))
      : 0;

  return (
    <div className="space-y-7">
      <AdminPageHeader
        title="Tổng quan"
        description={formatVietnameseWeekdayDate(overview?.generatedAt)}
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink transition-colors duration-150 hover:bg-app-bg-subtle motion-reduce:transition-none sm:w-auto"
            disabled={loading}
            onClick={() => void loadData()}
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
          summary={
            <div>
              <p className="font-semibold">Không tải được dữ liệu</p>
              <p className="mt-1 font-normal">{error}</p>
            </div>
          }
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void loadData()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {loading && !overview ? (
        <DashboardSkeleton />
      ) : summary ? (
        <>
          {/* Action queue: Cần xử lý */}
          <AdminDataPanel title="Cần xử lý">
            <ul className="divide-y divide-app-line">
              <li className="flex flex-wrap items-center gap-3.5 px-4 py-4 sm:flex-nowrap sm:px-5">
                <CreditCard className="h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-app-ink sm:text-base">
                    {summary.pendingPaymentOrders > 0
                      ? `${summary.pendingPaymentOrders.toLocaleString("vi-VN")} giao dịch chờ đối chiếu`
                      : "Không có giao dịch chờ đối chiếu"}
                  </p>
                  {latestPendingPayment ? (
                    <p className="mt-0.5 text-sm text-app-ink-muted">
                      Mới nhất: {formatVnd(latestPendingPayment.amount)}, tạo{" "}
                      {formatDate(latestPendingPayment.createdAt)}
                    </p>
                  ) : null}
                </div>
                <Button
                  asChild
                  size="sm"
                  variant={summary.pendingPaymentOrders > 0 ? "default" : "outline"}
                  className={
                    summary.pendingPaymentOrders > 0
                      ? "h-10 shrink-0 rounded-[10px] bg-app-accent px-4 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                      : "h-10 shrink-0 rounded-[10px] border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
                  }
                >
                  <Link to="/admin/payments">Đối chiếu</Link>
                </Button>
              </li>

              <li className="flex flex-wrap items-center gap-3.5 px-4 py-4 sm:flex-nowrap sm:px-5">
                <Undo2 className="h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-app-ink sm:text-base">
                    Yêu cầu hoàn tiền
                  </p>
                  <p className="mt-0.5 text-sm text-app-ink-muted">
                    Xem và đối chiếu các yêu cầu hoàn tiền gói Plus
                  </p>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-10 shrink-0 rounded-[10px] border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
                >
                  <Link to="/admin/refunds">Xem</Link>
                </Button>
              </li>

              <li className="flex flex-wrap items-center gap-3.5 px-4 py-4 sm:flex-nowrap sm:px-5">
                <ClipboardList className="h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-app-ink sm:text-base">
                    {pendingOrdersCount > 0
                      ? `${pendingOrdersCount.toLocaleString("vi-VN")} đơn kit chờ xác nhận`
                      : `${summary.physicalOrders.toLocaleString("vi-VN")} đơn kit`}
                  </p>
                  {pendingOrdersCount > 0 && summary.physicalOrders > orders.length ? (
                    <p className="mt-0.5 text-sm text-app-ink-muted">
                      Tính trong {orders.length} đơn gần nhất · tổng {summary.physicalOrders.toLocaleString("vi-VN")} đơn
                    </p>
                  ) : null}
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-10 shrink-0 rounded-[10px] border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
                >
                  <Link to="/admin/orders">Xem</Link>
                </Button>
              </li>

              <li className="flex flex-wrap items-center gap-3.5 px-4 py-4 sm:flex-nowrap sm:px-5">
                <Mail className="h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-app-ink sm:text-base">
                    {expiringCount > 0
                      ? `${expiringCount.toLocaleString("vi-VN")} gói Plus hết hạn trong 7 ngày`
                      : "Không có gói Plus nào sắp hết hạn trong 7 ngày"}
                  </p>
                  <p className="mt-0.5 text-sm text-app-ink-muted">
                    Email:{" "}
                    {emailConfigured
                      ? "đã cấu hình"
                      : (overview?.email.reason ?? "chưa cấu hình")}
                    .
                  </p>
                  {reminderResult ? (
                    <p className="mt-1 text-xs text-app-ink-muted">
                      Lần chạy gần nhất: quét {reminderResult.scanned}, gửi {reminderResult.sent},
                      trùng {reminderResult.duplicate}, bỏ qua {reminderResult.skipped}, lỗi{" "}
                      {reminderResult.failed}.
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 shrink-0 gap-2 rounded-[10px] border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
                  disabled={reminderLoading || !emailConfigured || expiringCount === 0}
                  onClick={() => void handleReminderRun()}
                >
                  {reminderLoading ? (
                    <Loader2
                      className="h-4 w-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : null}
                  Gửi email nhắc hạn
                </Button>
              </li>
            </ul>
          </AdminDataPanel>

          {reminderError ? (
            <AdminFeedbackBanner
              tone="error"
              summary={
                <div>
                  <p className="font-semibold">Không gửi được email nhắc hạn</p>
                  <p className="mt-1 font-normal">{reminderError}</p>
                </div>
              }
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={reminderLoading}
                  onClick={() => void handleReminderRun()}
                >
                  Thử gửi lại
                </Button>
              }
            />
          ) : null}

          {/* Unified 4-KPI strip matching mockup .stats */}
          <section
            aria-label="Chỉ số tổng quan"
            className={`${adminSurface.card} grid grid-cols-2 overflow-hidden lg:grid-cols-4`}
          >
            <div className="p-4 sm:p-5">
              <p
                className="font-display text-[22px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]"
                title={formatVnd(summary.revenueTotalVnd)}
              >
                {formatCompactVnd(summary.revenueTotalVnd)}
              </p>
              <p className="mt-1 text-[15px] font-medium text-app-ink">Tổng doanh thu</p>
              <p className="mt-0.5 text-sm text-app-ink-muted">
                {formatCompactVnd(summary.revenueLast30DaysVnd)} trong 30 ngày
              </p>
            </div>

            <div className="border-l border-app-line p-4 sm:p-5">
              <p className="font-display text-[22px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]">
                {summary.activePlusSubscriptions.toLocaleString("vi-VN")}
              </p>
              <p className="mt-1 text-[15px] font-medium text-app-ink">Đang dùng Plus</p>
              <p className="mt-0.5 text-sm text-app-ink-muted">{plusSharePercent}% người dùng</p>
            </div>

            <div className="border-t border-app-line p-4 sm:p-5 lg:border-l lg:border-t-0">
              <p className="font-display text-[22px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]">
                {summary.totalUsers.toLocaleString("vi-VN")}
              </p>
              <p className="mt-1 text-[15px] font-medium text-app-ink">Người dùng</p>
              <p className="mt-0.5 text-sm text-app-ink-muted">
                {summary.adminUsers} quản trị
                {summary.excludedUsers.test + summary.excludedUsers.internal > 0
                  ? ` · đã trừ ${summary.excludedUsers.test + summary.excludedUsers.internal} tài khoản thử/nội bộ`
                  : ""}
              </p>
            </div>

            <div className="border-l border-t border-app-line p-4 sm:p-5 lg:border-t-0">
              <p className="font-display text-[22px] font-bold leading-tight text-app-ink tabular-nums sm:text-[28px]">
                {summary.physicalOrders.toLocaleString("vi-VN")}
              </p>
              <p className="mt-1 text-[15px] font-medium text-app-ink">Đơn kit</p>
              <p className="mt-0.5 text-sm text-app-ink-muted">
                {summary.completedPaymentOrders.toLocaleString("vi-VN")} lượt thanh toán
              </p>
            </div>
          </section>

          {summary.excludedUsers.test > 0 || summary.excludedUsers.internal > 0 ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-app-ink-muted">
              <span>Dữ liệu đã loại khỏi tổng quan:</span>
              {summary.excludedUsers.test > 0 ? (
                <Link
                  to="/admin/users?operationalCategory=test"
                  className="font-semibold text-app-accent hover:underline"
                >
                  {summary.excludedUsers.test} tài khoản test
                </Link>
              ) : null}
              {summary.excludedUsers.internal > 0 ? (
                <Link
                  to="/admin/users?operationalCategory=internal"
                  className="font-semibold text-app-accent hover:underline"
                >
                  {summary.excludedUsers.internal} tài khoản nội bộ
                </Link>
              ) : null}
            </div>
          ) : null}

          {/* Revenue comparison from real overview API */}
          <AdminDataPanel
            title="Doanh thu"
            description="So sánh tổng doanh thu và 30 ngày gần nhất theo dữ liệu thật."
            actions={
              isRealMode() ? (
                <Link
                  to="/admin/reports/sales"
                  className="text-sm font-semibold text-app-accent hover:underline"
                >
                  Xem báo cáo
                </Link>
              ) : null
            }
            contentClassName="space-y-5 p-5 sm:p-6"
          >
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-app-ink-soft">Tổng doanh thu</span>
                <span className="font-display text-base font-bold tabular-nums text-app-ink">
                  {formatVnd(summary.revenueTotalVnd)}
                </span>
              </div>
              <div
                className="h-3 w-full overflow-hidden rounded-full bg-app-accent-soft"
                role="img"
                aria-label={`Tổng doanh thu ${formatVnd(summary.revenueTotalVnd)}`}
              >
                <div
                  className="h-full rounded-full bg-app-accent"
                  style={{ width: summary.revenueTotalVnd > 0 ? "100%" : "0%" }}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-app-ink-soft">
                  30 ngày gần nhất ({last30SharePercent}%)
                </span>
                <span className="font-display text-base font-bold tabular-nums text-app-ink">
                  {formatVnd(summary.revenueLast30DaysVnd)}
                </span>
              </div>
              <div
                className="h-3 w-full overflow-hidden rounded-full bg-app-accent-soft"
                role="img"
                aria-label={`Doanh thu 30 ngày gần nhất ${formatVnd(summary.revenueLast30DaysVnd)}, chiếm ${last30SharePercent}% tổng doanh thu`}
              >
                <div
                  className="h-full rounded-full bg-app-accent/65"
                  style={{ width: `${last30SharePercent}%` }}
                />
              </div>
            </div>
          </AdminDataPanel>

          {/* Recent payments & users */}
          <section className="grid gap-6 lg:grid-cols-2">
            <AdminDataPanel title="Thanh toán gần đây">
              <RecentPaymentList payments={overview?.recentPayments ?? []} />
            </AdminDataPanel>

            <AdminDataPanel title="Người dùng mới">
              <RecentUserList users={overview?.recentUsers ?? []} />
            </AdminDataPanel>
          </section>

          <RecentOrdersPreview orders={orders} onSeeAll={() => navigate("/admin/orders")} />
        </>
      ) : null}

      {!loading && !error && !summary ? (
        <AdminEmptyState
          title="Chưa có dữ liệu"
          description="Khi có người dùng và giao dịch đầu tiên, tổng quan vận hành sẽ hiển thị tại đây."
        />
      ) : null}
    </div>
  );
}

export default AdminDashboardPage;
