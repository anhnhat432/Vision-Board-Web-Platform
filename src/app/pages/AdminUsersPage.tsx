import { Download, Search, Users as UsersIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  type AdminClassifyUsersResult,
  type AdminOperationalCategory,
  type AdminOperationalClassificationReason,
  type AdminUserListItem,
  type AdminUserListParams,
  adminClassifyUsers,
  adminListUsers,
} from "@/services/adminService";
import {
  AdminBulkClassificationFeedback,
  type AdminBulkClassificationResult,
} from "../components/admin/AdminBulkClassificationFeedback";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminOperationalClassificationBadge } from "../components/admin/AdminOperationalClassificationBadge";
import { AdminOperationalClassificationDialog } from "../components/admin/AdminOperationalClassificationDialog";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { useAdminSearch } from "../components/admin/AdminSearchContext";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { AdminToolbar } from "../components/admin/AdminToolbar";
import { downloadCsv } from "../components/admin/csvExport";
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

const MAX_BULK_SELECTION = 100;

type UserOperationalCategory = AdminOperationalCategory | "all";

interface PendingBulkClassification {
  viewKey: string;
  payload: {
    category: AdminOperationalCategory;
    reason: AdminOperationalClassificationReason;
    note?: string;
  };
  changes: Array<{ userUid: string; requestId: string }>;
}

function parseOperationalCategory(value: string | null): UserOperationalCategory {
  if (value === "real" || value === "test" || value === "internal" || value === "all") return value;
  return "real";
}

function UserRowSkeleton() {
  return (
    <tr className="border-t border-app-line">
      <td className="px-4 py-3.5">
        <div className="h-4 w-4 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </td>
      <td className="px-4 py-3.5">
        <div className="space-y-1.5">
          <div className="h-4 w-36 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
          <div className="h-3 w-44 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
        </div>
      </td>
      <td className="px-4 py-3.5">
        <div className="h-5 w-16 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </td>
      <td className="px-4 py-3.5">
        <div className="h-4 w-20 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </td>
      <td className="px-4 py-3.5">
        <div className="h-5 w-28 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </td>
      <td className="px-4 py-3.5">
        <div className="h-4 w-20 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </td>
      <td className="px-4 py-3.5 text-right">
        <div className="ml-auto h-8 w-14 animate-pulse rounded bg-app-accent-soft motion-reduce:animate-none" />
      </td>
    </tr>
  );
}

export function AdminUsersPage() {
  const isCompact = useIsAdminCompact();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawOperationalCategory = searchParams.get("operationalCategory");
  const operationalCategory = parseOperationalCategory(rawOperationalCategory);
  const [items, setItems] = useState<AdminUserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [selectedUids, setSelectedUids] = useState<Set<string>>(() => new Set());
  const [selectionMessage, setSelectionMessage] = useState<string | null>(null);
  const [classificationOpen, setClassificationOpen] = useState(false);
  const [classificationBusy, setClassificationBusy] = useState(false);
  const [classificationError, setClassificationError] = useState<string | undefined>();
  const [pendingBulk, setPendingBulk] = useState<PendingBulkClassification | null>(null);
  const [bulkResult, setBulkResult] = useState<AdminBulkClassificationResult | null>(null);
  const requestGeneration = useRef(0);
  const previousCategorySourceRef = useRef(rawOperationalCategory);
  const categorySourceChanged = previousCategorySourceRef.current !== rawOperationalCategory;
  const currentPage = categorySourceChanged ? 1 : page;

  const activeParams = useMemo<AdminUserListParams>(
    () => ({
      page: currentPage,
      role: roleFilter,
      q: search,
      operationalCategory,
    }),
    [currentPage, operationalCategory, roleFilter, search],
  );
  const activeViewKey = useMemo(() => JSON.stringify(activeParams), [activeParams]);
  const currentViewRef = useRef({ key: activeViewKey, params: activeParams });
  currentViewRef.current = { key: activeViewKey, params: activeParams };

  const loadUsers = useCallback(async (params: AdminUserListParams) => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setError(null);
    try {
      const res = await withTimeout(
        adminListUsers(params),
        ADMIN_LOAD_TIMEOUT_MS,
        "Hết thời gian tải danh sách người dùng.",
      );
      if (generation !== requestGeneration.current) return;
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setPage(res.page);
      setHasLoaded(true);
    } catch (err) {
      if (generation !== requestGeneration.current) return;
      setError(getErrorMessage(err, "Không thể tải danh sách người dùng."));
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }, []);

  const clearClassificationState = useCallback(() => {
    setSelectedUids(new Set());
    setSelectionMessage(null);
    setClassificationOpen(false);
    setClassificationError(undefined);
    setPendingBulk(null);
    setBulkResult(null);
  }, []);

  useEffect(() => {
    if (rawOperationalCategory && rawOperationalCategory !== operationalCategory) {
      const normalized = new URLSearchParams(searchParams);
      normalized.set("operationalCategory", operationalCategory);
      setSearchParams(normalized, { replace: true });
    }
  }, [operationalCategory, rawOperationalCategory, searchParams, setSearchParams]);

  useEffect(() => {
    if (previousCategorySourceRef.current === rawOperationalCategory) return;
    previousCategorySourceRef.current = rawOperationalCategory;
    setPage(1);
    clearClassificationState();
  }, [clearClassificationState, rawOperationalCategory]);

  useEffect(() => {
    void loadUsers(activeParams);
  }, [activeParams, loadUsers]);

  const handleSearch = useCallback(
    (value: string) => {
      setSearch(value);
      setPage(1);
      clearClassificationState();
    },
    [clearClassificationState],
  );

  useAdminSearch(search, handleSearch, "Tìm tên, email hoặc mã người dùng");

  const handleRoleFilter = (role: string) => {
    setRoleFilter(role);
    setPage(1);
    clearClassificationState();
  };

  const handleCategoryChange = (value: string) => {
    const nextCategory = parseOperationalCategory(value);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("operationalCategory", nextCategory);
    setSearchParams(nextParams, { replace: true });
    setPage(1);
    clearClassificationState();
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    clearClassificationState();
  };

  const toggleUser = (uid: string) => {
    setSelectedUids((current) => {
      const next = new Set(current);
      if (next.has(uid)) {
        next.delete(uid);
        setSelectionMessage(null);
        return next;
      }
      if (next.size >= MAX_BULK_SELECTION) {
        setSelectionMessage(
          `Chỉ có thể chọn tối đa ${MAX_BULK_SELECTION} người dùng cho mỗi lần phân loại.`,
        );
        return current;
      }
      next.add(uid);
      setSelectionMessage(null);
      return next;
    });
  };

  const toggleVisibleUsers = () => {
    const visibleUids = items.map((item) => item.firebaseUid);
    const allVisibleSelected = visibleUids.every((uid) => selectedUids.has(uid));
    setSelectedUids((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        for (const uid of visibleUids) next.delete(uid);
        setSelectionMessage(null);
        return next;
      }
      const available = MAX_BULK_SELECTION - next.size;
      const missing = visibleUids.filter((uid) => !next.has(uid));
      for (const uid of missing.slice(0, Math.max(0, available))) next.add(uid);
      setSelectionMessage(
        missing.length > available
          ? `Chỉ có thể chọn tối đa ${MAX_BULK_SELECTION} người dùng cho mỗi lần phân loại.`
          : null,
      );
      return next;
    });
  };

  const submitBulkClassification = async (
    payload: PendingBulkClassification["payload"],
    changes?: PendingBulkClassification["changes"],
  ) => {
    const currentChanges =
      changes ?? [...selectedUids].map((userUid) => ({ userUid, requestId: crypto.randomUUID() }));
    if (currentChanges.length === 0) return;
    const submissionViewKey = currentViewRef.current.key;
    const command = { viewKey: submissionViewKey, payload, changes: currentChanges };
    setPendingBulk(command);
    setClassificationBusy(true);
    setClassificationError(undefined);
    try {
      const result: AdminClassifyUsersResult = await adminClassifyUsers({
        ...payload,
        changes: currentChanges,
      });
      const failed = result.results.filter(
        (item): item is { userUid: string; status: "failed"; errorCode: string } =>
          item.status === "failed",
      );
      const retryableUids = new Set(
        failed
          .filter((item) => item.errorCode === "admin_audit_commit_unknown")
          .map((item) => item.userUid),
      );
      const retryableChanges = currentChanges.filter((item) => retryableUids.has(item.userUid));
      if (submissionViewKey === currentViewRef.current.key) {
        setBulkResult({
          updated: result.results.filter((item) => item.status === "updated").length,
          unchanged: result.results.filter((item) => item.status === "unchanged").length,
          failed,
        });
        setPendingBulk(
          retryableChanges.length > 0
            ? { viewKey: submissionViewKey, payload, changes: retryableChanges }
            : null,
        );
        setSelectedUids(new Set(retryableChanges.map((item) => item.userUid)));
        setClassificationOpen(false);
      }
      await loadUsers(currentViewRef.current.params);
    } catch {
      if (submissionViewKey === currentViewRef.current.key) {
        setBulkResult({ updated: 0, unchanged: 0, failed: [], transportFailed: true });
        setClassificationError(undefined);
        setClassificationOpen(false);
      }
    } finally {
      setClassificationBusy(false);
    }
  };

  const retryPendingClassification = () => {
    if (!pendingBulk || pendingBulk.viewKey !== currentViewRef.current.key || classificationBusy)
      return;
    void submitBulkClassification(pendingBulk.payload, pendingBulk.changes);
  };

  // Preserve exact CSV headers and values from main.
  const handleExportCsv = () => {
    if (items.length === 0) return;
    const headers = ["UID", "Email", "Tên", "Vai trò", "Gói", "Ngày tạo"];
    const rows = items.map((u) => [
      u.firebaseUid,
      u.email,
      u.displayName,
      u.role === "admin" ? "Admin" : "User",
      u.subscription?.planCode === "PLUS" ? "Plus" : "Free",
      formatDate(u.createdAt),
    ]);
    downloadCsv(`users-${new Date().toISOString().slice(0, 10)}`, headers, rows);
    toast.success(`Đã xuất ${items.length} người dùng.`);
  };

  const visibleUids = items.map((item) => item.firebaseUid);
  const allVisibleSelected =
    visibleUids.length > 0 && visibleUids.every((uid) => selectedUids.has(uid));
  const retryUnknownCommit =
    pendingBulk &&
    bulkResult?.failed.some((item) => item.errorCode === "admin_audit_commit_unknown");
  const showBulkActions = selectedUids.size > 0 || pendingBulk?.viewKey === activeViewKey;
  const initialLoadFailed = Boolean(error) && !hasLoaded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Người dùng"
        description={hasLoaded ? `${total.toLocaleString("vi-VN")} người dùng` : undefined}
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:w-auto"
            disabled={loading || items.length === 0}
            onClick={handleExportCsv}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Xuất CSV
          </Button>
        }
      />

      <AdminToolbar
        label="Bộ lọc người dùng"
        meta={hasLoaded ? `${total.toLocaleString("vi-VN")} kết quả` : undefined}
      >
        <div className="relative w-full sm:min-w-[260px] sm:flex-1 md:hidden">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            name="admin-user-search"
            aria-label="Tìm kiếm người dùng"
            autoComplete="off"
            placeholder="Tìm tên, email hoặc mã người dùng"
            value={search}
            onChange={(event) => handleSearch(event.target.value)}
            className={`${adminInput} pl-10`}
          />
        </div>

        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Lọc theo vai trò</legend>
          {(["all", "user", "admin"] as const).map((role) => {
            const active = roleFilter === role;
            return (
              <button
                key={role}
                type="button"
                aria-pressed={active}
                onClick={() => handleRoleFilter(role)}
                className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none ${
                  active
                    ? "border-app-ink bg-app-ink text-app-bg"
                    : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
                }`}
              >
                {role === "all" ? "Tất cả" : role === "admin" ? "Quản trị" : "Người dùng"}
              </button>
            );
          })}
        </fieldset>

        <select
          aria-label="Phân loại vận hành"
          value={operationalCategory}
          onChange={(event) => handleCategoryChange(event.target.value)}
          className="h-10 min-w-[148px] rounded-xl border border-app-line bg-app-surface pl-3 pr-8 text-sm text-app-ink"
        >
          <option value="real">Dữ liệu thật</option>
          <option value="test">Test</option>
          <option value="internal">Nội bộ</option>
          <option value="all">Tất cả</option>
        </select>
      </AdminToolbar>

      {showBulkActions ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-app-line bg-app-surface px-4 py-3">
          <p className="text-sm font-medium text-app-ink">
            Đã chọn {selectedUids.size}/{MAX_BULK_SELECTION} người dùng.
          </p>
          <Button
            type="button"
            size="sm"
            className="h-9 rounded-[10px] bg-app-accent px-3.5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
            disabled={selectedUids.size === 0 || classificationBusy}
            onClick={() => {
              setClassificationError(undefined);
              setClassificationOpen(true);
            }}
          >
            Phân loại {selectedUids.size} người dùng
          </Button>
          {pendingBulk?.viewKey === activeViewKey ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
              disabled={classificationBusy}
              onClick={retryPendingClassification}
            >
              {retryUnknownCommit ? "Thử lại mục chưa rõ kết quả" : "Thử lại phân loại"}
            </Button>
          ) : null}
          {selectionMessage ? (
            <p role="status" aria-live="polite" className="text-sm text-app-status-warning">
              {selectionMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      {bulkResult ? (
        <AdminBulkClassificationFeedback result={bulkResult} onDismiss={() => setBulkResult(null)} />
      ) : null}

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadUsers(activeParams)}
            >
              Thử lại
            </Button>
          }
        />
      ) : null}

      {initialLoadFailed ? null : (
        <AdminDataPanel busy={loading}>
          {isCompact ? (
          loading && items.length === 0 ? (
            <div className="p-6 text-center text-sm text-app-ink-muted" role="status">
              Đang tải danh sách người dùng...
            </div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon={UsersIcon}
                title="Không tìm thấy người dùng"
                description={search ? "Thử thay đổi từ khóa tìm kiếm." : "Chưa có người dùng nào."}
              />
            </div>
          ) : (
            <ul className="divide-y divide-app-line">
              {items.map((user) => (
                <li key={user.firebaseUid} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${user.email || user.firebaseUid}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-app-line-strong text-app-accent accent-app-accent"
                        checked={selectedUids.has(user.firebaseUid)}
                        onChange={() => toggleUser(user.firebaseUid)}
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/admin/users/${user.firebaseUid}`}
                          className="block truncate font-semibold text-app-ink transition-colors hover:text-app-accent motion-reduce:transition-none"
                        >
                          {user.displayName || user.email}
                        </Link>
                        <p className="truncate text-sm text-app-ink-muted">{user.email}</p>
                      </div>
                    </div>
                    <AdminStatusBadge
                      tone={user.subscription?.planCode === "PLUS" ? "completed" : "neutral"}
                    >
                      {user.subscription?.planCode === "PLUS" ? "Plus" : "Miễn phí"}
                    </AdminStatusBadge>
                  </div>

                  <dl className="space-y-1.5 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-app-ink-muted">Vai trò</dt>
                      <dd className="font-medium text-app-ink">
                        {user.role === "admin" ? "Quản trị" : "Người dùng"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-app-ink-muted">Trạng thái dữ liệu</dt>
                      <dd>
                        <AdminOperationalClassificationBadge
                          classification={user.operationalClassification}
                        />
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-app-ink-muted">Tham gia</dt>
                      <dd className="text-app-ink-soft">{formatDate(user.createdAt)}</dd>
                    </div>
                  </dl>

                  <div className="pt-1">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
                    >
                      <Link to={`/admin/users/${user.firebaseUid}`}>Mở</Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">Danh sách người dùng</caption>
              <thead>
                <tr className="border-b border-app-line bg-app-bg-subtle/80">
                  <th scope="col" className="w-12 px-4 py-3">
                    <label className="inline-flex min-h-6 min-w-6 items-center justify-center">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả người dùng trên trang"
                        className="h-4 w-4 rounded border-app-line-strong text-app-accent accent-app-accent"
                        checked={allVisibleSelected}
                        disabled={loading || items.length === 0}
                        onChange={toggleVisibleUsers}
                      />
                    </label>
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Người dùng
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Gói
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Vai trò
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Trạng thái dữ liệu
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-app-ink-muted">
                    Tham gia
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-sm font-semibold text-app-ink-muted">
                    <span className="sr-only">Hành động</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-line">
                {loading ? (
                  <>
                    <UserRowSkeleton />
                    <UserRowSkeleton />
                    <UserRowSkeleton />
                    <UserRowSkeleton />
                    <UserRowSkeleton />
                  </>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-4">
                      <AdminEmptyState
                        icon={UsersIcon}
                        title="Không tìm thấy người dùng"
                        description={
                          search ? "Thử thay đổi từ khóa tìm kiếm." : "Chưa có người dùng nào."
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  items.map((user) => (
                    <tr
                      key={user.firebaseUid}
                      className="transition-colors duration-100 hover:bg-app-bg-subtle/40 motion-reduce:transition-none"
                    >
                      <td className="px-4 py-3.5">
                        <label className="inline-flex min-h-6 min-w-6 items-center justify-center">
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${user.email || user.firebaseUid}`}
                            className="h-4 w-4 rounded border-app-line-strong text-app-accent accent-app-accent"
                            checked={selectedUids.has(user.firebaseUid)}
                            onChange={() => toggleUser(user.firebaseUid)}
                          />
                        </label>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/admin/users/${user.firebaseUid}`}
                          className="group block min-w-0"
                        >
                          <p className="max-w-[240px] truncate font-semibold text-app-ink transition-colors duration-150 group-hover:text-app-accent motion-reduce:transition-none">
                            {user.displayName || user.email}
                          </p>
                          <p className="max-w-[240px] truncate text-sm text-app-ink-muted">
                            {user.email}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <AdminStatusBadge
                          tone={user.subscription?.planCode === "PLUS" ? "completed" : "neutral"}
                        >
                          {user.subscription?.planCode === "PLUS" ? "Plus" : "Miễn phí"}
                        </AdminStatusBadge>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-app-ink">
                        {user.role === "admin" ? "Quản trị" : "Người dùng"}
                      </td>
                      <td className="px-4 py-3.5">
                        <AdminOperationalClassificationBadge
                          classification={user.operationalClassification}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-app-ink-muted">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-9 rounded-[10px] border-app-line bg-app-surface px-3.5 text-app-ink hover:bg-app-bg-subtle"
                        >
                          <Link to={`/admin/users/${user.firebaseUid}`}>Mở</Link>
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        </AdminDataPanel>
      )}

      {totalPages > 1 ? (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          disabled={loading}
          itemLabel="người dùng"
          onPageChange={handlePageChange}
        />
      ) : null}

      <AdminOperationalClassificationDialog
        open={classificationOpen}
        targetType="user"
        targetLabel={`${selectedUids.size} người dùng đã chọn`}
        initialCategory="real"
        pending={classificationBusy}
        error={classificationError}
        onOpenChange={(open) => {
          if (!classificationBusy) {
            setClassificationOpen(open);
            if (!open) setClassificationError(undefined);
          }
        }}
        onConfirm={(payload) => submitBulkClassification(payload)}
      />
    </div>
  );
}
