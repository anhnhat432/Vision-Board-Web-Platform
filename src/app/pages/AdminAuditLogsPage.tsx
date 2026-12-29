import { FileText, Search } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import {
  type AdminAuditLogEntry,
  type AdminAuditLogListParams,
  adminListAuditLogs,
} from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { AdminToolbar } from "../components/admin/AdminToolbar";
import { adminInput } from "../components/admin/tokens";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import {
  ADMIN_LOAD_TIMEOUT_MS,
  formatDate,
  getErrorMessage,
  withTimeout,
} from "../components/admin/utils";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";

function AuditRowSkeleton() {
  return (
    <TableRow>
      <TableCell>
        <div className="h-4 w-36 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </TableCell>
      <TableCell>
        <div className="h-4 w-24 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </TableCell>
      <TableCell>
        <div className="h-4 w-40 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </TableCell>
      <TableCell>
        <div className="h-4 w-24 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </TableCell>
      <TableCell>
        <div className="h-5 w-20 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </TableCell>
    </TableRow>
  );
}

function PayloadPreview({
  action,
  payload,
}: {
  action: string;
  payload?: Record<string, unknown> | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  if (!payload || Object.keys(payload).length === 0) return null;

  const entries = Object.entries(payload);
  const preview = entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${String(v).slice(0, 40)}`)
    .join(", ");

  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        aria-label={`${expanded ? "Ẩn" : "Xem"} chi tiết ${action}`}
        className="text-xs text-app-ink-muted transition-colors hover:text-app-ink motion-reduce:transition-none"
        onClick={() => setExpanded((current) => !current)}
      >
        {expanded ? "Thu gọn" : `${preview}${entries.length > 3 ? "..." : ""}`}
      </button>
      {expanded ? (
        <pre
          id={contentId}
          className="mt-1 max-h-32 overflow-auto rounded-lg bg-app-bg-subtle p-2 text-xs text-app-ink-soft"
        >
          {JSON.stringify(payload, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

export function AdminAuditLogsPage() {
  const isCompact = useIsAdminCompact();
  const [items, setItems] = useState<AdminAuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchAction, setSearchAction] = useState("");
  const [searchActor, setSearchActor] = useState("");
  const limit = 30;

  const load = useCallback(async (params: AdminAuditLogListParams) => {
    setLoading(true);
    setError(null);
    try {
      const res = await withTimeout(
        adminListAuditLogs(params),
        ADMIN_LOAD_TIMEOUT_MS,
        "Hết thời gian tải nhật ký hệ thống.",
      );
      setItems(res.items);
      setTotal(res.total);
      setPage(res.page);
      setHasLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err, "Không thể tải nhật ký hệ thống."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load({
      page: 1,
      action: searchAction || undefined,
      actorUid: searchActor || undefined,
      limit,
    });
  }, [load, searchAction, searchActor]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const initialLoadFailed = Boolean(error) && !hasLoaded;

  const handlePageChange = (newPage: number) => {
    void load({
      page: newPage,
      action: searchAction || undefined,
      actorUid: searchActor || undefined,
      limit,
    });
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Nhật ký hệ thống"
        description={hasLoaded ? `${total.toLocaleString("vi-VN")} hành động` : undefined}
      />

      <AdminToolbar
        label="Bộ lọc nhật ký hệ thống"
        meta={hasLoaded ? `Hiển thị ${items.length} / ${total} hành động` : undefined}
      >
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Lọc theo hành động"
            autoComplete="off"
            placeholder="Tìm hành động..."
            value={searchAction}
            onChange={(event) => {
              setPage(1);
              setSearchAction(event.target.value);
            }}
            className={`${adminInput} pl-10`}
          />
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Lọc theo người thực hiện"
            autoComplete="off"
            placeholder="Tìm mã người thực hiện..."
            value={searchActor}
            onChange={(event) => {
              setPage(1);
              setSearchActor(event.target.value);
            }}
            className={`${adminInput} pl-10`}
          />
        </div>
      </AdminToolbar>

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void load({
                  page,
                  action: searchAction || undefined,
                  actorUid: searchActor || undefined,
                  limit,
                })
              }
            >
              Thử lại
            </Button>
          }
        />
      ) : null}

      {initialLoadFailed ? null : (
        <AdminDataPanel title="Nhật ký hệ thống đã ghi nhận" visuallyHiddenTitle busy={loading}>
          {isCompact ? (
          loading && items.length === 0 ? (
            <div className="p-6 text-center text-sm text-app-ink-muted" role="status">
              Đang tải nhật ký hệ thống...
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon={FileText}
                title="Chưa có nhật ký hệ thống"
                description="Chưa có hành động quản trị nào được ghi nhận."
              />
            </div>
          ) : (
            <ul className="divide-y divide-app-line">
              {items.map((log, i) => (
                <li key={log._id || i} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-app-ink">{log.action}</p>
                      <PayloadPreview action={log.action} payload={log.payload} />
                    </div>
                    <AdminStatusBadge tone={log.success ? "completed" : "failed"}>
                      {log.success ? "Thành công" : "Thất bại"}
                    </AdminStatusBadge>
                  </div>
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Đối tượng</dt>
                      <dd className="min-w-0 break-all text-right font-mono text-xs text-app-ink">
                        {log.target}
                        {log.targetId ? ` (${log.targetId})` : ""}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Người thực hiện</dt>
                      <dd className="min-w-0 truncate text-right text-app-ink-soft" title={log.actorEmail || log.actorUid}>
                        {log.actorEmail || log.actorUid}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Lúc</dt>
                      <dd className="text-app-ink-muted">{formatDate(log.timestamp)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          )
        ) : (
          <Table containerClassName="rounded-none border-0 shadow-none" className="text-[15px]">
            <TableCaption className="sr-only">Danh sách nhật ký hệ thống</TableCaption>
            <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
              <TableRow className="border-app-line hover:bg-transparent">
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Hành động
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Đối tượng
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Người thực hiện
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Lúc
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Kết quả
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-app-line">
              {loading && items.length === 0 ? (
                <>
                  <AuditRowSkeleton />
                  <AuditRowSkeleton />
                  <AuditRowSkeleton />
                  <AuditRowSkeleton />
                  <AuditRowSkeleton />
                </>
              ) : items.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="whitespace-normal p-4">
                    <AdminEmptyState
                      icon={FileText}
                      title="Chưa có nhật ký hệ thống"
                      description="Chưa có hành động quản trị nào được ghi nhận."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                items.map((log, i) => (
                  <TableRow key={log._id || i} className="border-app-line hover:bg-app-bg-subtle/40">
                    <TableCell className="align-top">
                      <span className="font-mono text-sm font-semibold text-app-ink">
                        {log.action}
                      </span>
                      <PayloadPreview action={log.action} payload={log.payload} />
                    </TableCell>
                    <TableCell className="align-top font-mono text-xs text-app-ink-soft">
                      <span>{log.target}</span>
                      {log.targetId ? (
                        <span className="ml-1 text-app-ink-muted">({log.targetId})</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="align-top">
                      <p
                        className="max-w-[220px] truncate text-sm text-app-ink"
                        title={log.actorUid}
                      >
                        {log.actorEmail || log.actorUid}
                      </p>
                      {log.actorEmail ? (
                        <p className="mt-0.5 max-w-[220px] truncate font-mono text-xs text-app-ink-muted">
                          {log.actorUid}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap align-top text-sm text-app-ink-muted">
                      {formatDate(log.timestamp)}
                    </TableCell>
                    <TableCell className="align-top">
                      <AdminStatusBadge tone={log.success ? "completed" : "failed"}>
                        {log.success ? "Thành công" : "Thất bại"}
                      </AdminStatusBadge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
        </AdminDataPanel>
      )}

      {totalPages > 1 ? (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          disabled={loading}
          itemLabel="nhật ký hệ thống"
          onPageChange={handlePageChange}
        />
      ) : null}
    </div>
  );
}
