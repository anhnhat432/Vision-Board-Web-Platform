import { CreditCard, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  type AdminOperationalClassificationSummary,
  type AdminOperationalScope,
  type AdminSubscriptionListItem,
  adminListSubscriptions,
} from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import {
  AdminOperationalClassificationBadge,
  getAdminOperationalClassificationSourceLabel,
} from "../components/admin/AdminOperationalClassificationBadge";
import { AdminOperationalScopeFilter } from "../components/admin/AdminOperationalScopeFilter";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { AdminToolbar } from "../components/admin/AdminToolbar";
import { adminInput } from "../components/admin/tokens";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import { formatDate, getErrorMessage } from "../components/admin/utils";
import { Button } from "../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";

const SUB_STATUS_TONES: Record<string, "completed" | "pending" | "failed" | "expired"> = {
  active: "completed",
  trialing: "completed",
  past_due: "pending",
  canceled: "failed",
  incomplete: "expired",
  unpaid: "pending",
};

const SUB_STATUS_LABELS: Record<string, string> = {
  active: "Hoạt động",
  trialing: "Dùng thử",
  past_due: "Quá hạn",
  canceled: "Đã hủy",
  incomplete: "Chưa hoàn tất",
  unpaid: "Chưa thanh toán",
};

const CYCLE_LABELS: Record<string, string> = {
  month: "Hằng tháng",
  monthly: "Hằng tháng",
  year: "Hằng năm",
  yearly: "Hằng năm",
  twelve_week: "12 tuần",
  twelve_weeks: "12 tuần",
};

const DEFAULT_OPERATIONAL_CLASSIFICATION: AdminOperationalClassificationSummary = {
  effectiveCategory: "real",
  source: "default",
};

function getSubscriptionClassification(
  subscription: AdminSubscriptionListItem,
): AdminOperationalClassificationSummary {
  return subscription.operationalClassification ?? DEFAULT_OPERATIONAL_CLASSIFICATION;
}

function getDaysRemainingLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs)) return null;
  const days = Math.ceil(diffMs / 86_400_000);
  if (days < 0) return `Quá hạn ${Math.abs(days)} ngày`;
  if (days === 0) return "Hết hạn hôm nay";
  return `Còn ${days} ngày`;
}

export function AdminSubscriptionsPage() {
  const isCompact = useIsAdminCompact();
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";

  const [items, setItems] = useState<AdminSubscriptionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [operationalScope, setOperationalScope] = useState<AdminOperationalScope>("real");
  const limit = 30;

  const load = useCallback(
    async (p: number, status: string, plan: string, scope: AdminOperationalScope) => {
      setLoading(true);
      setError(null);
      try {
        const res = await adminListSubscriptions({
          status,
          planCode: plan,
          operationalScope: scope,
          page: p,
          limit,
        });
        setItems(res.items);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages);
      } catch (err) {
        setError(getErrorMessage(err, "Không thể tải danh sách gói đăng ký."));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (authLoading || userProfileLoading) return;
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    void load(1, statusFilter, planFilter, operationalScope);
  }, [authLoading, isAdmin, load, operationalScope, statusFilter, planFilter, user, userProfileLoading]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Gói đăng ký"
        description={`${total.toLocaleString("vi-VN")} gói đăng ký`}
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:w-auto"
            disabled={loading}
            onClick={() => void load(page, statusFilter, planFilter, operationalScope)}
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

      {/* Quick status chips matching mockup */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "Tất cả"],
            ["active", "Đang hoạt động"],
            ["past_due", "Quá hạn"],
            ["canceled", "Đã hủy"],
          ] as const
        ).map(([statusKey, label]) => {
          const active = statusFilter === statusKey;
          return (
            <button
              key={statusKey}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStatusFilter(statusKey);
                setPage(1);
              }}
              className={`inline-flex h-10 items-center rounded-full border px-4 text-[15px] font-medium transition-colors duration-150 motion-reduce:transition-none ${
                active
                  ? "border-app-ink bg-app-ink text-app-bg"
                  : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <AdminToolbar
        label="Bộ lọc gói đăng ký"
        meta={`${total.toLocaleString("vi-VN")} gói đăng ký`}
      >
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger
            className={`${adminInput} w-full sm:w-48`}
            aria-label="Trạng thái gói đăng ký"
          >
            <SelectValue placeholder="Trạng thái" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            <SelectItem value="active">Đang hoạt động</SelectItem>
            <SelectItem value="trialing">Dùng thử</SelectItem>
            <SelectItem value="past_due">Quá hạn</SelectItem>
            <SelectItem value="canceled">Đã hủy</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={planFilter}
          onValueChange={(v) => {
            setPlanFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className={`${adminInput} w-full sm:w-40`} aria-label="Loại gói đăng ký">
            <SelectValue placeholder="Gói" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả gói</SelectItem>
            <SelectItem value="PLUS">Plus</SelectItem>
            <SelectItem value="FREE">Miễn phí</SelectItem>
          </SelectContent>
        </Select>
        <div className="w-full sm:w-48">
          <AdminOperationalScopeFilter
            value={operationalScope}
            onChange={(scope) => {
              setOperationalScope(scope);
              setPage(1);
            }}
          />
        </div>
      </AdminToolbar>

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={
            <div>
              <p className="font-semibold">Không tải được danh sách gói đăng ký</p>
              <p className="mt-1 font-normal">{error}</p>
            </div>
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void load(page, statusFilter, planFilter, operationalScope)}
            >
              Thử lại
            </Button>
          }
        />
      ) : null}

      <AdminDataPanel title="Danh sách gói đăng ký" visuallyHiddenTitle busy={loading}>
        {isCompact ? (
          loading && items.length === 0 ? (
            <div className="p-6 text-center text-sm text-app-ink-muted" role="status">
              Đang tải gói đăng ký...
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon={CreditCard}
                title="Không có gói đăng ký nào"
                description="Thử đổi bộ lọc."
              />
            </div>
          ) : (
            <ul className="divide-y divide-app-line">
              {items.map((sub) => {
                const classification = getSubscriptionClassification(sub);
                const daysLeft = getDaysRemainingLabel(sub.currentPeriodEnd);
                return (
                  <li key={sub.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-app-ink">
                          {sub.userDisplayName || sub.userEmail}
                        </p>
                        <p className="truncate text-sm text-app-ink-muted">{sub.userEmail}</p>
                      </div>
                      <AdminStatusBadge tone={SUB_STATUS_TONES[sub.status] ?? "neutral"}>
                        {SUB_STATUS_LABELS[sub.status] ?? sub.status}
                      </AdminStatusBadge>
                    </div>
                    <dl className="space-y-1.5 text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-app-ink-muted">Gói & chu kỳ</dt>
                        <dd className="font-medium text-app-ink">
                          {sub.planCode === "PLUS" ? "Plus" : "Miễn phí"} ·{" "}
                          {sub.billingCycle ? (CYCLE_LABELS[sub.billingCycle] ?? sub.billingCycle) : "—"}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-app-ink-muted">Hết hạn</dt>
                        <dd className="text-right">
                          <span className="block font-semibold text-app-ink">
                            {sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "—"}
                          </span>
                          {daysLeft ? (
                            <span className="block text-xs text-app-ink-muted">{daysLeft}</span>
                          ) : null}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-app-ink-muted">Bắt đầu</dt>
                        <dd className="text-app-ink-soft">{formatDate(sub.createdAt)}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="shrink-0 text-app-ink-muted">Phân loại</dt>
                        <dd className="flex flex-wrap items-center justify-end gap-1.5 text-xs text-app-ink-muted">
                          <AdminOperationalClassificationBadge classification={classification} />
                          <span>{getAdminOperationalClassificationSourceLabel(classification.source)}</span>
                        </dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[15px]">
              <caption className="sr-only">Danh sách gói đăng ký</caption>
              <thead>
                <tr className="border-b border-app-line bg-app-bg-subtle/80">
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Người dùng
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Chu kỳ
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Hết hạn
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Bắt đầu
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Trạng thái
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Phân loại
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-line">
                {loading && items.length === 0 ? (
                  Array.from({ length: 5 }, (_, i) => `subscription-skeleton-${i}`).map(
                    (skeletonKey) => (
                      <tr key={skeletonKey}>
                        <td className="px-4 py-3.5">
                          <div className="h-4 w-36 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="h-4 w-20 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="h-4 w-28 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="h-4 w-24 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="h-5 w-20 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="h-4 w-28 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                        </td>
                      </tr>
                    ),
                  )
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4">
                      <AdminEmptyState
                        icon={CreditCard}
                        title="Không có gói đăng ký nào"
                        description="Thử đổi bộ lọc."
                      />
                    </td>
                  </tr>
                ) : (
                  items.map((sub) => {
                    const classification = getSubscriptionClassification(sub);
                    const daysLeft = getDaysRemainingLabel(sub.currentPeriodEnd);
                    return (
                      <tr
                        key={sub.id}
                        className="transition-colors duration-100 hover:bg-app-bg-subtle/40 motion-reduce:transition-none"
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-app-ink">
                            {sub.userDisplayName || sub.userEmail}
                          </p>
                          <p className="text-sm text-app-ink-muted">{sub.userEmail}</p>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-app-ink">
                          <p>
                            {sub.billingCycle
                              ? (CYCLE_LABELS[sub.billingCycle] ?? sub.billingCycle)
                              : "—"}
                          </p>
                          <p className="text-xs text-app-ink-muted">
                            {sub.planCode === "PLUS" ? "Gói Plus" : "Miễn phí"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-sm">
                          <p className="font-semibold text-app-ink">
                            {sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "—"}
                          </p>
                          {daysLeft ? (
                            <p className="text-xs text-app-ink-muted">{daysLeft}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-app-ink-muted">
                          {formatDate(sub.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <AdminStatusBadge tone={SUB_STATUS_TONES[sub.status] ?? "neutral"}>
                            {SUB_STATUS_LABELS[sub.status] ?? sub.status}
                          </AdminStatusBadge>
                        </td>
                        <td className="px-4 py-3.5">
                          <AdminOperationalClassificationBadge classification={classification} />
                          <p className="mt-1 text-xs text-app-ink-muted">
                            {getAdminOperationalClassificationSourceLabel(classification.source)}
                          </p>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </AdminDataPanel>

      {totalPages > 1 ? (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          disabled={loading}
          itemLabel="gói đăng ký"
          onPageChange={(nextPage) =>
            void load(nextPage, statusFilter, planFilter, operationalScope)
          }
        />
      ) : null}
    </div>
  );
}

export default AdminSubscriptionsPage;
