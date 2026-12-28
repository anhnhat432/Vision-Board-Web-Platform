import { Info, Loader2, Mail, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { type AdminEmailEventItem, adminListEmailEvents } from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import { formatDate, getErrorMessage } from "../components/admin/utils";
import { Button } from "../components/ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";

const EMAIL_STATUS_TONES: Record<string, "completed" | "pending" | "failed" | "expired"> = {
  sent: "completed",
  processed: "completed",
  skipped: "expired",
  failed: "failed",
  ignored: "expired",
  received: "pending",
};

const EMAIL_STATUS_LABELS: Record<string, string> = {
  sent: "Đã gửi",
  processed: "Đã xử lý",
  skipped: "Bỏ qua",
  failed: "Lỗi",
  ignored: "Đã bỏ qua",
  received: "Đã nhận",
};

export function AdminEmailHistoryPage() {
  const isCompact = useIsAdminCompact();
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";

  const [items, setItems] = useState<AdminEmailEventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const limit = 30;

  const load = useCallback(async (p: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminListEmailEvents({ page: p, limit });
      setItems(res.items);
      setTotal(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setHasLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err, "Không thể tải lịch sử email."));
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
    void load(1);
  }, [authLoading, isAdmin, load, user, userProfileLoading]);

  const failedCount = items.filter((item) => item.status === "failed").length;
  const initialLoadFailed = Boolean(error) && !hasLoaded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Email nhắc hạn"
        description={
          hasLoaded
            ? failedCount > 0
              ? `${total.toLocaleString("vi-VN")} email đã xử lý · ${failedCount} lỗi trên trang này`
              : `${total.toLocaleString("vi-VN")} email đã xử lý`
            : undefined
        }
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Button
              asChild
              className="h-11 flex-1 gap-2 rounded-xl bg-app-accent px-4 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover sm:flex-none"
            >
              <Link to="/admin/dashboard">
                <Mail className="h-4 w-4" aria-hidden="true" />
                Gửi email nhắc
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
              disabled={loading}
              onClick={() => void load(page)}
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
          </div>
        }
      />

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={error}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void load(page)}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {initialLoadFailed ? null : (
        <AdminDataPanel title="Email đã xử lý" visuallyHiddenTitle busy={loading}>
          {isCompact ? (
          loading && items.length === 0 ? (
            <div className="p-6 text-center text-sm text-app-ink-muted" role="status">
              Đang tải lịch sử email...
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon={Mail}
                title="Chưa có email nào"
                description="Email nhắc hạn sẽ xuất hiện ở đây sau khi quản trị viên gửi."
              />
            </div>
          ) : (
            <ul className="divide-y divide-app-line">
              {items.map((evt) => (
                <li key={evt.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-app-ink">
                        {evt.userDisplayName || evt.userEmail}
                      </p>
                      <p className="truncate text-sm text-app-ink-muted">{evt.userEmail}</p>
                    </div>
                    <AdminStatusBadge tone={EMAIL_STATUS_TONES[evt.status] ?? "neutral"}>
                      {EMAIL_STATUS_LABELS[evt.status] ?? evt.status}
                    </AdminStatusBadge>
                  </div>
                  <dl className="space-y-1 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-app-ink-muted">Nội dung</dt>
                      <dd className="font-medium text-app-ink">Nhắc gia hạn Plus</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-app-ink-muted">Gửi lúc</dt>
                      <dd className="text-app-ink-soft">
                        {formatDate(evt.processedAt ?? evt.createdAt)}
                      </dd>
                    </div>
                    {evt.error ? (
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-app-ink-muted">Lỗi</dt>
                        <dd className="min-w-0 break-words text-right text-app-status-error">
                          {evt.error}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </li>
              ))}
            </ul>
          )
        ) : (
          <Table containerClassName="rounded-none border-0 shadow-none" className="text-[15px]">
            <TableCaption className="sr-only">Lịch sử email</TableCaption>
            <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
              <TableRow className="border-app-line hover:bg-transparent">
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Người nhận
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Nội dung
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Gửi lúc
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Kết quả
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Lỗi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-app-line">
              {loading && items.length === 0 ? (
                Array.from({ length: 5 }, (_, i) => `email-history-skeleton-${i}`).map(
                  (skeletonKey) => (
                    <TableRow key={skeletonKey}>
                      <TableCell>
                        <div className="h-4 w-36 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                      </TableCell>
                      <TableCell>
                        <div className="h-4 w-28 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                      </TableCell>
                      <TableCell>
                        <div className="h-4 w-24 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                      </TableCell>
                      <TableCell>
                        <div className="h-5 w-16 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                      </TableCell>
                      <TableCell>
                        <div className="h-4 w-20 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
                      </TableCell>
                    </TableRow>
                  ),
                )
              ) : items.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="whitespace-normal p-4">
                    <AdminEmptyState
                      icon={Mail}
                      title="Chưa có email nào"
                      description="Email nhắc hạn sẽ xuất hiện ở đây sau khi quản trị viên gửi."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                items.map((evt) => (
                  <TableRow key={evt.id} className="border-app-line hover:bg-app-bg-subtle/40">
                    <TableCell>
                      <p className="font-semibold text-app-ink">
                        {evt.userDisplayName || evt.userEmail}
                      </p>
                      <p className="text-sm text-app-ink-muted">{evt.userEmail}</p>
                    </TableCell>
                    <TableCell className="text-sm text-app-ink">Nhắc gia hạn Plus</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-app-ink-muted">
                      {formatDate(evt.processedAt ?? evt.createdAt)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge tone={EMAIL_STATUS_TONES[evt.status] ?? "neutral"}>
                        {EMAIL_STATUS_LABELS[evt.status] ?? evt.status}
                      </AdminStatusBadge>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-xs text-app-status-error">
                      {evt.error || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
        </AdminDataPanel>
      )}

      <div className="flex items-start gap-3 rounded-xl bg-app-accent-soft px-4 py-3.5 text-[15px] text-app-ink">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
        <p>Email nhắc hạn được gửi bằng tay từ trang Tổng quan. Chưa có lịch gửi tự động.</p>
      </div>

      {totalPages > 1 ? (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          disabled={loading}
          itemLabel="email"
          onPageChange={(nextPage) => void load(nextPage)}
        />
      ) : null}
    </div>
  );
}

export default AdminEmailHistoryPage;
