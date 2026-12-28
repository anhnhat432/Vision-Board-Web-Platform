import {
  ClipboardList,
  Download,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/auth/AuthContext";
import type {
  AdminClassificationMutationPayload,
  AdminOperationalClassificationSummary,
  AdminOperationalScope,
} from "@/services/adminService";
import {
  type AdminApiOrder,
  type AdminOrderListResponse,
  type AdminUpdateOrderPayload,
  type ApiOrder,
  type ApiOrderStatus,
  adminClassifyPhysicalOrder,
  adminExportOrders,
  adminGetOrders,
  adminUpdateOrder,
  adminUpdateOrderStatus,
} from "@/services/orderService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import {
  AdminOperationalClassificationBadge,
  getAdminOperationalClassificationSourceLabel,
} from "../components/admin/AdminOperationalClassificationBadge";
import { AdminOperationalClassificationDialog } from "../components/admin/AdminOperationalClassificationDialog";
import { AdminOperationalScopeFilter } from "../components/admin/AdminOperationalScopeFilter";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { useAdminPendingCounts } from "../components/admin/AdminPendingCountsContext";
import { useAdminSearch } from "../components/admin/AdminSearchContext";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { AdminToolbar } from "../components/admin/AdminToolbar";
import {
  ADMIN_STATUS_TRANSITIONS,
  ORDER_STATUS_ACTION_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
} from "../components/admin/statusMappings";
import { adminInput } from "../components/admin/tokens";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import {
  ADMIN_LOAD_TIMEOUT_MS,
  formatDate,
  formatVnd,
  getErrorMessage,
  withTimeout,
} from "../components/admin/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Textarea } from "../components/ui/textarea";

const STATUS_FILTER_ORDER: Array<ApiOrderStatus | "all"> = [
  "all",
  "pending",
  "confirmed",
  "printing",
  "shipping",
  "delivered",
  "cancelled",
];

type OrderListView = {
  query: string;
  statusFilter: ApiOrderStatus | "all";
  frameFilter: string;
  dateFrom: string;
  dateTo: string;
  operationalScope: AdminOperationalScope;
  page: number;
};

function getErrorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "errorCode" in error
    ? String(error.errorCode)
    : undefined;
}

const DEFAULT_OPERATIONAL_CLASSIFICATION: AdminOperationalClassificationSummary = {
  effectiveCategory: "real",
  source: "default",
};

function normalizeOrderOperationalClassification(order: AdminApiOrder): AdminApiOrder {
  return order.operationalClassification
    ? order
    : { ...order, operationalClassification: DEFAULT_OPERATIONAL_CLASSIFICATION };
}

function getEditableOperationalReason(
  reason: AdminOperationalClassificationSummary["reason"],
): AdminClassificationMutationPayload["reason"] | undefined {
  return reason === "legacy_sales_test" || reason === "legacy_sales_internal" ? undefined : reason;
}

function OrderActions({
  order,
  busy,
  onTransition,
  onRequestCancel,
}: {
  order: ApiOrder;
  busy: boolean;
  onTransition: (orderId: string, nextStatus: ApiOrderStatus) => void;
  onRequestCancel: (order: ApiOrder) => void;
}) {
  const allowed = ADMIN_STATUS_TRANSITIONS[order.status] ?? [];
  if (allowed.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowed
        .filter((status) => status !== "cancelled")
        .map((nextStatus) => {
          const isPrimaryAction = order.status === "pending" && nextStatus === "confirmed";
          return (
            <Button
              key={nextStatus}
              type="button"
              size="sm"
              variant={isPrimaryAction ? "default" : "outline"}
              className={
                isPrimaryAction
                  ? "h-8 rounded-[9px] bg-app-accent px-3 text-xs text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                  : "h-8 rounded-[9px] border-app-line bg-app-surface px-3 text-xs text-app-ink hover:bg-app-bg-subtle"
              }
              disabled={busy}
              onClick={() => onTransition(order.id, nextStatus)}
            >
              {ORDER_STATUS_ACTION_LABELS[nextStatus]}
            </Button>
          );
        })}
      {allowed.includes("cancelled") ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-status-error hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error"
          disabled={busy}
          onClick={() => onRequestCancel(order)}
        >
          Hủy đơn
        </Button>
      ) : null}
    </div>
  );
}

export function AdminOrdersPage() {
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";
  const { setOrdersPending } = useAdminPendingCounts();
  const isCompact = useIsAdminCompact();

  const [orders, setOrders] = useState<AdminApiOrder[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [statusCounts, setStatusCounts] = useState<Record<ApiOrderStatus | "all", number>>({
    all: 0,
    pending: 0,
    confirmed: 0,
    printing: 0,
    shipping: 0,
    delivered: 0,
    cancelled: 0,
  });
  const [frameOptions, setFrameOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApiOrderStatus | "all">("all");
  const [frameFilter, setFrameFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [operationalScope, setOperationalScope] = useState<AdminOperationalScope>("real");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const loadGeneration = useRef(0);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<ApiOrder | null>(null);
  const [classificationOrder, setClassificationOrder] = useState<AdminApiOrder | null>(null);
  const [classificationBusy, setClassificationBusy] = useState(false);
  const [classificationError, setClassificationError] = useState<string | undefined>();
  const classificationRequestRef = useRef<{ commandKey: string; requestId: string } | null>(null);
  const classificationMutationRef = useRef(0);
  const classificationViewKeyRef = useRef<string | null>(null);
  const currentViewKeyRef = useRef("");
  const currentViewRef = useRef<OrderListView>({
    query: "",
    statusFilter: "all",
    frameFilter: "all",
    dateFrom: "",
    dateTo: "",
    operationalScope: "real",
    page: 1,
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkCancelConfirmOpen, setBulkCancelConfirmOpen] = useState(false);

  const [editOrder, setEditOrder] = useState<ApiOrder | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState<{
    fullName: string;
    email: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    note: string;
    adminNote: string;
  }>({
    fullName: "",
    email: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    note: "",
    adminNote: "",
  });

  const resetListPosition = useCallback(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, []);
  const handleSearchChange = useCallback(
    (next: string) => {
      resetListPosition();
      setQuery(next);
    },
    [resetListPosition],
  );
  useAdminSearch(query, handleSearchChange, "Tìm tên, email, mã đơn, số điện thoại");
  const currentView: OrderListView = {
    query,
    statusFilter,
    frameFilter,
    dateFrom,
    dateTo,
    operationalScope,
    page,
  };
  const viewKey = JSON.stringify(currentView);
  currentViewKeyRef.current = viewKey;
  currentViewRef.current = currentView;

  const loadOrders = useCallback(
    async (view = currentViewRef.current, requestViewKey = JSON.stringify(view)) => {
      const generation = ++loadGeneration.current;
      setLoading(true);
      setError(null);
      try {
        const data = (await withTimeout(
          adminGetOrders({
            q: view.query,
            status: view.statusFilter,
            frame: view.frameFilter,
            dateFrom: view.dateFrom || undefined,
            dateTo: view.dateTo || undefined,
            operationalScope: view.operationalScope,
            page: view.page,
            limit: 30,
          }),
          ADMIN_LOAD_TIMEOUT_MS,
          "Máy chủ phản hồi quá lâu. Render có thể đang cold start; hãy thử lại sau vài giây.",
        )) as AdminOrderListResponse;
        if (generation !== loadGeneration.current || requestViewKey !== currentViewKeyRef.current)
          return;
        const boundedPages = Math.max(1, data.totalPages);
        if (view.page > boundedPages) {
          setPage(boundedPages);
          return;
        }
        setOrders(data.items.map(normalizeOrderOperationalClassification));
        setTotalPages(boundedPages);
        setStatusCounts(data.statusCounts);
        setFrameOptions(data.frameOptions);
        setHasLoaded(true);
      } catch (err) {
        if (generation === loadGeneration.current && requestViewKey === currentViewKeyRef.current)
          setError(getErrorMessage(err, "Không thể tải danh sách đơn hàng."));
      } finally {
        if (generation === loadGeneration.current && requestViewKey === currentViewKeyRef.current)
          setLoading(false);
      }
    },
    [],
  );

  // A classification dialog cannot outlive the server view it was opened from.
  useEffect(() => {
    if (classificationViewKeyRef.current === viewKey) return;
    classificationViewKeyRef.current = viewKey;
    classificationMutationRef.current += 1;
    classificationRequestRef.current = null;
    setClassificationOrder(null);
    setClassificationBusy(false);
    setClassificationError(undefined);
  }, [viewKey]);

  useEffect(() => {
    if (authLoading || userProfileLoading) return;
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    void loadOrders(currentViewRef.current, viewKey);
  }, [authLoading, isAdmin, loadOrders, user, userProfileLoading, viewKey]);

  const handleTransition = async (orderId: string, nextStatus: ApiOrderStatus) => {
    setBusyOrderId(orderId);
    try {
      await adminUpdateOrderStatus(orderId, { status: nextStatus });
      await loadOrders();
      toast.success(`Đơn ${orderId.slice(-6)} → ${ORDER_STATUS_LABELS[nextStatus]}`);
    } catch (err) {
      toast.error(getErrorMessage(err, "Cập nhật thất bại."));
    } finally {
      setBusyOrderId(null);
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelOrderTarget) return;
    const targetId = cancelOrderTarget.id;
    await handleTransition(targetId, "cancelled");
    setCancelOrderTarget(null);
  };

  const handleEditOpen = (order: ApiOrder) => {
    setEditOrder(order);
    setEditForm({
      fullName: order.fullName || "",
      email: order.email || "",
      phone: order.phone || "",
      line1: order.shippingAddress?.line1 || "",
      line2: order.shippingAddress?.line2 || "",
      city: order.shippingAddress?.city || "",
      note: order.note || "",
      adminNote: order.adminNote || "",
    });
  };

  const handleEditSave = async () => {
    if (!editOrder) return;
    setEditSaving(true);
    try {
      const payload: AdminUpdateOrderPayload = {
        fullName: editForm.fullName.trim() || undefined,
        email: editForm.email.trim() || undefined,
        phone: editForm.phone.trim() || undefined,
        shippingAddress: {
          line1: editForm.line1.trim(),
          line2: editForm.line2.trim() || undefined,
          city: editForm.city.trim(),
          country: "",
        },
        note: editForm.note.trim() || undefined,
        adminNote: editForm.adminNote.trim() || undefined,
      };
      await adminUpdateOrder(editOrder.id, payload);
      await loadOrders();
      toast.success(`Đã cập nhật đơn ${editOrder.id.slice(-6)}.`);
      setEditOrder(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể cập nhật đơn hàng."));
    } finally {
      setEditSaving(false);
    }
  };

  const counts = statusCounts;

  const handleExportCsv = async () => {
    setExportBusy(true);
    setExportError(null);
    try {
      const exported = await adminExportOrders({
        q: query,
        status: statusFilter,
        frame: frameFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        operationalScope,
      });
      const url = URL.createObjectURL(exported.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = exported.filename || `orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(getErrorMessage(err, "Không thể xuất đơn hàng. Thử lại."));
    } finally {
      setExportBusy(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === orders.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(orders.map((o) => o.id)));
    }
  };

  const handleBulkStatus = async (status: ApiOrderStatus) => {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    let done = 0;
    let failed = 0;
    const ids = [...selectedIds];
    for (const orderId of ids) {
      try {
        await adminUpdateOrderStatus(orderId, { status });
        done++;
      } catch {
        failed++;
      }
    }
    setSelectedIds(new Set());
    setBulkBusy(false);
    if (done > 0) await loadOrders();
    if (failed > 0) {
      toast.warning(`Đã cập nhật ${done} đơn, ${failed} đơn thất bại.`);
    } else {
      toast.success(`Đã chuyển ${done} đơn sang "${ORDER_STATUS_LABELS[status]}".`);
    }
  };

  const openClassification = (order: AdminApiOrder) => {
    classificationMutationRef.current += 1;
    classificationRequestRef.current = null;
    setClassificationError(undefined);
    setClassificationOrder(order);
  };

  const handleClassification = async (
    payload: Omit<AdminClassificationMutationPayload, "requestId">,
  ) => {
    const order = classificationOrder;
    if (!order) return;
    if (order.operationalClassification.source === "user" && payload.category === "real") {
      setClassificationError(
        "Phân loại tài khoản đang kiểm soát đơn này. Hãy khôi phục tài khoản từ trang Người dùng.",
      );
      return;
    }
    const commandKey = JSON.stringify({
      id: order.id,
      ...payload,
      note: payload.note?.trim() || null,
    });
    const current = classificationRequestRef.current;
    const requestId =
      current?.commandKey === commandKey ? current.requestId : crypto.randomUUID();
    const requestViewKey = currentViewKeyRef.current;
    classificationRequestRef.current = { commandKey, requestId };
    const mutation = ++classificationMutationRef.current;
    setClassificationBusy(true);
    setClassificationError(undefined);
    try {
      const result = await adminClassifyPhysicalOrder(order.id, { ...payload, requestId });
      if (
        mutation !== classificationMutationRef.current ||
        classificationOrder?.id !== order.id ||
        requestViewKey !== currentViewKeyRef.current
      )
        return;
      if (result.status === "updated" || result.status === "unchanged") {
        await loadOrders();
        if (
          mutation !== classificationMutationRef.current ||
          requestViewKey !== currentViewKeyRef.current
        )
          return;
        classificationRequestRef.current = null;
        setClassificationOrder(null);
      } else {
        classificationRequestRef.current = null;
        setClassificationError("Không thể phân loại đơn in. Hãy thử lại.");
      }
    } catch (err) {
      if (
        mutation !== classificationMutationRef.current ||
        requestViewKey !== currentViewKeyRef.current
      )
        return;
      const errorCode = getErrorCode(err);
      if (errorCode === "admin_classification_request_conflict") {
        await loadOrders();
        if (
          mutation !== classificationMutationRef.current ||
          requestViewKey !== currentViewKeyRef.current
        )
          return;
        setClassificationError("Dữ liệu đã thay đổi. Danh sách đã được tải lại.");
      } else if (errorCode === "admin_audit_commit_unknown" || !errorCode) {
        setClassificationError("Kết quả phân loại chưa rõ. Hãy thử lại cùng yêu cầu này.");
      } else {
        classificationRequestRef.current = null;
        setClassificationError("Không thể phân loại đơn in. Hãy thử lại.");
      }
    } finally {
      if (
        mutation === classificationMutationRef.current &&
        requestViewKey === currentViewKeyRef.current
      )
        setClassificationBusy(false);
    }
  };

  useEffect(() => {
    setOrdersPending(counts.pending || undefined);
    return () => setOrdersPending(undefined);
  }, [counts.pending, setOrdersPending]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== "all" ||
    frameFilter !== "all" ||
    dateFrom.length > 0 ||
    dateTo.length > 0 ||
    operationalScope !== "real";
  const showSelectionBar = selectedIds.size > 0 || bulkBusy;
  const initialLoadFailed = Boolean(error) && !hasLoaded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Đơn hàng"
        description={
          initialLoadFailed
            ? undefined
            : counts.pending > 0
              ? `${counts.pending} đơn đang chờ bạn xác nhận`
              : hasLoaded
                ? `${counts.all.toLocaleString("vi-VN")} đơn trong phạm vi hiện tại`
                : undefined
        }
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:flex-none"
              disabled={loading || exportBusy}
              onClick={() => void handleExportCsv()}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exportBusy ? "Đang xuất..." : "Xuất CSV"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:flex-none"
              disabled={loading}
              onClick={() => void loadOrders()}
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

      {/* Status chips matching mockup .chips */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lọc theo trạng thái">
        {STATUS_FILTER_ORDER.map((status) => {
          const active = statusFilter === status;
          const label = status === "all" ? "Tất cả" : ORDER_STATUS_LABELS[status];
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                resetListPosition();
                setStatusFilter(status);
              }}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium transition-colors duration-150 motion-reduce:transition-none ${
                active
                  ? "border-app-ink bg-app-ink text-app-bg"
                  : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
              }`}
            >
              <span>{label}</span>
              {hasLoaded ? <span className="tabular-nums opacity-80">{counts[status]}</span> : null}
            </button>
          );
        })}
      </div>

      {/* Filter toolbar */}
      <AdminToolbar
        label="Bộ lọc đơn in"
        meta={hasLoaded ? `${counts.all.toLocaleString("vi-VN")} đơn trong phạm vi hiện tại` : undefined}
      >
        <div className="relative w-full sm:min-w-[260px] sm:flex-1 md:hidden">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Tìm kiếm đơn in"
            autoComplete="off"
            placeholder="Tìm tên, email, mã đơn, số điện thoại"
            value={query}
            onChange={(event) => handleSearchChange(event.target.value)}
            className={`${adminInput} pl-10`}
          />
        </div>

        <Button
          type="button"
          variant="outline"
          className="h-10 w-full gap-2 rounded-[10px] border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle sm:hidden"
          aria-expanded={mobileFiltersOpen}
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Bộ lọc
        </Button>

        <div
          className={`${mobileFiltersOpen ? "grid" : "hidden"} w-full grid-cols-1 gap-2.5 sm:contents`}
        >
          <div className="w-full sm:w-44">
            <Select
              value={frameFilter}
              onValueChange={(value) => {
                resetListPosition();
                setFrameFilter(value);
              }}
            >
              <SelectTrigger className={adminInput} aria-label="Khung">
                <SelectValue placeholder="Mọi loại khung" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Mọi loại khung</SelectItem>
                {frameOptions.map((frame) => (
                  <SelectItem key={frame} value={frame}>
                    {frame}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Input
            type="date"
            value={dateFrom}
            onChange={(event) => {
              resetListPosition();
              setDateFrom(event.target.value);
            }}
            className={`${adminInput} w-full sm:w-40`}
            aria-label="Lọc từ ngày"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(event) => {
              resetListPosition();
              setDateTo(event.target.value);
            }}
            className={`${adminInput} w-full sm:w-40`}
            aria-label="Lọc đến ngày"
          />
          <div className="w-full sm:w-44">
            <AdminOperationalScopeFilter
              value={operationalScope}
              onChange={(scope) => {
                resetListPosition();
                setOperationalScope(scope);
              }}
            />
          </div>
        </div>
      </AdminToolbar>

      {error ? (
        <AdminFeedbackBanner
          tone="error"
          summary={
            <div>
              <p className="font-semibold">Không tải được đơn hàng</p>
              <p className="mt-1 font-normal">{error}</p>
            </div>
          }
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void loadOrders()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {exportError ? (
        <AdminFeedbackBanner
          tone="error"
          summary={exportError}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={exportBusy}
              onClick={() => void handleExportCsv()}
            >
              Thử xuất lại
            </Button>
          }
          onDismiss={() => setExportError(null)}
          dismissLabel="Đóng lỗi xuất đơn in"
        />
      ) : null}

      {/* Bulk Actions Bar */}
      {showSelectionBar ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-app-line bg-app-surface px-4 py-3">
          <label className="flex cursor-pointer select-none items-center gap-2">
            <input
              type="checkbox"
              aria-label="Chọn tất cả đơn trên trang"
              className="h-4 w-4 rounded border-app-line-strong text-app-accent accent-app-accent"
              checked={selectedIds.size === orders.length && orders.length > 0}
              onChange={toggleSelectAll}
            />
            <span className="text-sm font-medium text-app-ink">
              Đã chọn {selectedIds.size}/{orders.length}
            </span>
          </label>
          {selectedIds.size > 0 ? (
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-app-ink-muted">Chuyển sang:</span>
              {(["confirmed", "printing", "shipping", "delivered"] as ApiOrderStatus[]).map(
                (status) => (
                  <Button
                    key={status}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg border-app-line bg-app-surface text-xs text-app-ink hover:bg-app-bg-subtle"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkStatus(status)}
                  >
                    {ORDER_STATUS_ACTION_LABELS[status]}
                  </Button>
                ),
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-lg border-app-line bg-app-surface text-xs text-app-status-error hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error"
                disabled={bulkBusy}
                onClick={() => setBulkCancelConfirmOpen(true)}
              >
                Hủy đơn
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 text-xs text-app-ink-muted"
                onClick={() => setSelectedIds(new Set())}
              >
                Bỏ chọn
              </Button>
            </div>
          ) : null}
          {bulkBusy ? (
            <Loader2
              className="ml-2 h-4 w-4 animate-spin text-app-ink-muted motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : null}
        </div>
      ) : null}

      {initialLoadFailed ? null : (
        <AdminDataPanel title="Danh sách đơn in" visuallyHiddenTitle busy={loading}>
          {loading && orders.length === 0 ? (
          <div className="flex min-h-[32vh] items-center justify-center p-6" role="status">
            <Loader2
              className="h-6 w-6 animate-spin text-app-ink-muted motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">Đang tải danh sách đơn in...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-4">
            <AdminEmptyState
              icon={ClipboardList}
              title={hasActiveFilters ? "Không tìm thấy đơn phù hợp" : "Chưa có đơn hàng nào"}
              description={
                hasActiveFilters
                  ? "Thử bỏ bộ lọc hoặc thay đổi từ khóa tìm kiếm."
                  : "Đơn hàng từ người dùng sẽ xuất hiện ở đây khi có."
              }
            />
          </div>
        ) : isCompact ? (
          /* Mobile card list matching design-mockup/mobile/45-admin-don-hang.png */
          <ul className="divide-y divide-app-line">
            {orders.map((order) => {
              const frameLabel =
                order.lines?.find((line) => line.type === "frame")?.label ?? order.kitType ?? "—";
              const themeLabels =
                order.lines?.filter((line) => line.type === "theme").map((l) => l.label) ?? [];
              const productSummary = [frameLabel, ...themeLabels].filter((v) => v && v !== "—").join(", ") || "—";
              const shippingAddr = order.shippingAddress;
              const addressText = shippingAddr
                ? [shippingAddr.line1, shippingAddr.line2, shippingAddr.city]
                    .filter(Boolean)
                    .join(", ")
                : "—";

              return (
                <li key={order.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Chọn đơn ${order.id}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-app-line-strong text-app-accent accent-app-accent"
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleSelect(order.id)}
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="block font-semibold text-app-ink transition-colors hover:text-app-accent motion-reduce:transition-none"
                        >
                          {order.fullName}
                        </Link>
                        <p className="text-sm text-app-ink-muted">{order.phone || order.email}</p>
                      </div>
                    </div>
                    <AdminStatusBadge tone={ORDER_STATUS_TONES[order.status]}>
                      {ORDER_STATUS_LABELS[order.status]}
                    </AdminStatusBadge>
                  </div>

                  <dl className="space-y-1.5 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Đơn</dt>
                      <dd className="min-w-0 text-right">
                        <span className="block font-mono font-semibold text-app-ink">{order.id}</span>
                        <span className="block text-xs text-app-ink-muted">
                          {formatDate(order.createdAt)}
                        </span>
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Sản phẩm</dt>
                      <dd className="min-w-0 text-right font-medium text-app-ink">
                        {productSummary}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Tổng</dt>
                      <dd className="font-semibold tabular-nums text-app-ink">
                        {order.totalVnd ? formatVnd(order.totalVnd) : "—"}
                      </dd>
                    </div>
                    {addressText !== "—" ? (
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="shrink-0 text-app-ink-muted">Địa chỉ</dt>
                        <dd className="min-w-0 text-right text-app-ink-soft">{addressText}</dd>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Phân loại</dt>
                      <dd className="flex flex-wrap items-center justify-end gap-1.5 text-xs text-app-ink-muted">
                        <AdminOperationalClassificationBadge
                          classification={order.operationalClassification}
                        />
                        {order.operationalClassification.source !== "default" ? (
                          <span>
                            {getAdminOperationalClassificationSourceLabel(
                              order.operationalClassification.source,
                            )}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  </dl>

                  {order.note ? (
                    <p className="rounded-xl bg-app-bg-subtle px-3 py-2 text-xs text-app-ink-soft">
                      Ghi chú: {order.note}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <OrderActions
                      order={order}
                      busy={busyOrderId === order.id}
                      onTransition={(id, status) => void handleTransition(id, status)}
                      onRequestCancel={setCancelOrderTarget}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                      onClick={() => handleEditOpen(order)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Sửa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                      disabled={classificationBusy}
                      onClick={() => openClassification(order)}
                    >
                      Phân loại dữ liệu
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          /* Desktop table matching design-mockup/web/45-admin-don-hang.png — fits 1280px cleanly */
          <Table containerClassName="rounded-none border-0 shadow-none" className="min-w-0 text-[14px]">
            <TableCaption className="sr-only">Danh sách đơn hàng</TableCaption>
            <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
              <TableRow className="border-app-line hover:bg-transparent">
                <TableHead scope="col" className="w-9 px-3">
                  <span className="sr-only">Chọn</span>
                </TableHead>
                <TableHead scope="col" className="px-3 text-sm font-semibold text-app-ink-muted">
                  Khách
                </TableHead>
                <TableHead scope="col" className="px-3 text-sm font-semibold text-app-ink-muted">
                  Đơn
                </TableHead>
                <TableHead scope="col" className="px-3 text-sm font-semibold text-app-ink-muted">
                  Sản phẩm
                </TableHead>
                <TableHead scope="col" className="px-3 text-right text-sm font-semibold text-app-ink-muted">
                  Tổng
                </TableHead>
                <TableHead scope="col" className="px-3 text-sm font-semibold text-app-ink-muted">
                  Trạng thái
                </TableHead>
                <TableHead scope="col" className="px-3 text-right text-sm font-semibold text-app-ink-muted">
                  Hành động
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-app-line">
              {orders.map((order) => {
                const frameLabel =
                  order.lines?.find((line) => line.type === "frame")?.label ?? order.kitType ?? "—";
                const themeLabels =
                  order.lines?.filter((line) => line.type === "theme").map((l) => l.label) ?? [];
                const productSummary =
                  [frameLabel, ...themeLabels].filter((v) => v && v !== "—").join(", ") || "—";

                return (
                  <TableRow key={order.id} className="border-app-line hover:bg-app-bg-subtle/40">
                    <TableCell className="w-9 px-3 align-top">
                      <input
                        type="checkbox"
                        aria-label={`Chọn đơn ${order.id}`}
                        className="mt-1 h-4 w-4 rounded border-app-line-strong text-app-accent accent-app-accent"
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleSelect(order.id)}
                      />
                    </TableCell>
                    <TableCell className="max-w-[185px] whitespace-normal px-3 align-top">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="block font-semibold text-app-ink transition-colors hover:text-app-accent motion-reduce:transition-none"
                      >
                        {order.fullName}
                      </Link>
                      <p className="text-xs text-app-ink-muted">{order.phone || "—"}</p>
                      <p className="truncate text-xs text-app-ink-muted" title={order.email}>
                        {order.email}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[175px] whitespace-normal px-3 align-top">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="block font-mono text-xs font-semibold text-app-ink transition-colors hover:text-app-accent motion-reduce:transition-none"
                      >
                        {order.id}
                      </Link>
                      <p className="text-xs text-app-ink-muted">{formatDate(order.createdAt)}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <AdminOperationalClassificationBadge
                          classification={order.operationalClassification}
                        />
                        {order.operationalClassification.source !== "default" ? (
                          <span className="text-xs text-app-ink-muted">
                            {getAdminOperationalClassificationSourceLabel(
                              order.operationalClassification.source,
                            )}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[185px] whitespace-normal px-3 align-top">
                      <p className="text-sm leading-snug text-app-ink">{productSummary}</p>
                      {order.note ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-app-ink-muted">
                          Ghi chú: {order.note}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 text-right align-top font-semibold tabular-nums text-app-ink">
                      {order.totalVnd ? formatVnd(order.totalVnd) : "—"}
                    </TableCell>
                    <TableCell className="px-3 align-top">
                      <AdminStatusBadge tone={ORDER_STATUS_TONES[order.status]}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </AdminStatusBadge>
                    </TableCell>
                    <TableCell className="whitespace-normal px-3 text-right align-top">
                      <div className="flex flex-col items-end gap-1">
                        <OrderActions
                          order={order}
                          busy={busyOrderId === order.id}
                          onTransition={(id, status) => void handleTransition(id, status)}
                          onRequestCancel={setCancelOrderTarget}
                        />
                        <div className="flex flex-wrap justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                            onClick={() => handleEditOpen(order)}
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Sửa
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                            disabled={classificationBusy}
                            onClick={() => openClassification(order)}
                          >
                            Phân loại dữ liệu
                          </Button>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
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
          itemLabel="đơn in"
          onPageChange={(nextPage) => {
            setSelectedIds(new Set());
            setPage(nextPage);
          }}
        />
      ) : null}

      {/* Confirm cancel order (irreversible) */}
      <AlertDialog
        open={cancelOrderTarget !== null}
        onOpenChange={(open) => {
          if (!open && busyOrderId === null) setCancelOrderTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy đơn hàng này?</AlertDialogTitle>
            <AlertDialogDescription>
              Đơn <span className="font-mono font-semibold">{cancelOrderTarget?.id ?? "—"}</span>{" "}
              của {cancelOrderTarget?.fullName ?? "khách hàng"} sẽ chuyển sang trạng thái Đã hủy và
              không thể tiếp tục xử lý.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyOrderId !== null}>Giữ lại</AlertDialogCancel>
            <AlertDialogAction
              disabled={busyOrderId !== null}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              onClick={(event) => {
                event.preventDefault();
                void confirmCancelOrder();
              }}
            >
              {busyOrderId !== null ? "Đang hủy..." : "Xác nhận hủy đơn"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm bulk cancel orders (irreversible) */}
      <AlertDialog
        open={bulkCancelConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !bulkBusy) setBulkCancelConfirmOpen(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy {selectedIds.size} đơn hàng đã chọn?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedIds.size} đơn hàng đã chọn sẽ chuyển sang trạng thái Đã hủy và không thể tiếp
              tục xử lý.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkBusy}>Giữ lại</AlertDialogCancel>
            <AlertDialogAction
              disabled={bulkBusy || selectedIds.size === 0}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              onClick={(event) => {
                event.preventDefault();
                void handleBulkStatus("cancelled").finally(() => {
                  setBulkCancelConfirmOpen(false);
                });
              }}
            >
              {bulkBusy ? "Đang hủy..." : `Xác nhận hủy ${selectedIds.size} đơn`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Order Dialog */}
      <Dialog
        open={editOrder !== null}
        onOpenChange={(open) => {
          if (!open && !editSaving) setEditOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Sửa thông tin đơn hàng</DialogTitle>
            <DialogDescription>
              Mã đơn: <span className="font-mono text-xs">{editOrder?.id}</span> ·{" "}
              {editOrder?.fullName}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-fullName">Họ tên</Label>
                <Input
                  id="edit-fullName"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, fullName: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-phone">Số điện thoại</Label>
                <Input
                  id="edit-phone"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Địa chỉ giao hàng</Label>
              <Input
                placeholder="Địa chỉ (dòng 1)"
                value={editForm.line1}
                onChange={(e) => setEditForm((prev) => ({ ...prev, line1: e.target.value }))}
              />
              <Input
                className="mt-2"
                placeholder="Địa chỉ (dòng 2)"
                value={editForm.line2}
                onChange={(e) => setEditForm((prev) => ({ ...prev, line2: e.target.value }))}
              />
              <Input
                className="mt-2"
                placeholder="Thành phố"
                value={editForm.city}
                onChange={(e) => setEditForm((prev) => ({ ...prev, city: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-note">Ghi chú khách hàng</Label>
              <Textarea
                id="edit-note"
                rows={2}
                value={editForm.note}
                onChange={(e) => setEditForm((prev) => ({ ...prev, note: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-adminNote">Ghi chú nội bộ</Label>
              <Textarea
                id="edit-adminNote"
                rows={2}
                value={editForm.adminNote}
                onChange={(e) => setEditForm((prev) => ({ ...prev, adminNote: e.target.value }))}
                placeholder="Ghi chú chỉ quản trị viên nhìn thấy..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOrder(null)}
              disabled={editSaving}
            >
              Hủy
            </Button>
            <Button
              type="button"
              className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              disabled={editSaving}
              onClick={() => void handleEditSave()}
            >
              {editSaving ? (
                <>
                  <Loader2
                    className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Đang lưu...
                </>
              ) : (
                "Lưu thay đổi"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AdminOperationalClassificationDialog
        open={classificationOrder !== null}
        targetType="physical_order"
        targetLabel={classificationOrder?.id ?? "đơn in"}
        initialCategory={classificationOrder?.operationalClassification.effectiveCategory ?? "real"}
        initialReason={getEditableOperationalReason(
          classificationOrder?.operationalClassification.reason,
        )}
        initialNote={classificationOrder?.operationalClassification.note}
        pending={classificationBusy}
        error={classificationError}
        disableRealCategory={
          classificationOrder?.operationalClassification.source === "user" &&
          classificationOrder.operationalClassification.effectiveCategory !== "real"
        }
        disabledRealCategoryReason="Phân loại tài khoản đang kiểm soát đơn này. Hãy khôi phục tài khoản từ trang Người dùng."
        onOpenChange={(open) => {
          if (!open && !classificationBusy) {
            classificationMutationRef.current += 1;
            classificationRequestRef.current = null;
            setClassificationOrder(null);
            setClassificationError(undefined);
          }
        }}
        onConfirm={handleClassification}
      />
    </div>
  );
}

export default AdminOrdersPage;
