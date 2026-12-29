import { CreditCard, Download, Info, Loader2, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  type AdminClassificationMutationPayload,
  type AdminOperationalClassificationSummary,
  type AdminOperationalScope,
  type AdminPaymentOrderSummary,
  adminClassifyPaymentOrder,
  adminCompletePaymentOrderManually,
  adminListPaymentOrders,
  adminReconcilePaymentOrderPayerSource,
} from "@/services/adminService";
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
import {
  AdminPaymentPayerEvidenceDialog,
  getPayerEvidenceDescription,
} from "../components/admin/AdminPaymentPayerEvidenceDialog";
import { useAdminPendingCounts } from "../components/admin/AdminPendingCountsContext";
import { useAdminSearch } from "../components/admin/AdminSearchContext";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { AdminToolbar } from "../components/admin/AdminToolbar";
import { downloadCsv } from "../components/admin/csvExport";
import {
  PAYMENT_STATUS_FILTERS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
} from "../components/admin/statusMappings";
import { adminInput } from "../components/admin/tokens";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import { formatDate, formatVnd, getErrorMessage } from "../components/admin/utils";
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
import { Textarea } from "../components/ui/textarea";

const SEARCH_DEBOUNCE_MS = 350;

const PAYER_SOURCE_LABELS = {
  internal: "Nội bộ",
  external: "Nguồn ngoài",
  unknown: "Chưa xác định",
} as const;

const PAYER_SOURCE_CLASS_NAMES = {
  internal: "text-app-status-warning",
  external: "text-app-accent",
  unknown: "text-app-ink-muted",
} as const;

const DEFAULT_OPERATIONAL_CLASSIFICATION: AdminOperationalClassificationSummary = {
  effectiveCategory: "real",
  source: "default",
};

function normalizePaymentOperationalClassification(
  payment: AdminPaymentOrderSummary,
): AdminPaymentOrderSummary {
  return payment.operationalClassification
    ? payment
    : { ...payment, operationalClassification: DEFAULT_OPERATIONAL_CLASSIFICATION };
}

function getEditableOperationalReason(
  reason: AdminOperationalClassificationSummary["reason"],
): AdminClassificationMutationPayload["reason"] | undefined {
  return reason === "legacy_sales_test" || reason === "legacy_sales_internal" ? undefined : reason;
}

function getPaymentOwnerLabel(payment: AdminPaymentOrderSummary): string {
  return payment.user?.displayName || payment.user?.email || payment.userId;
}

function getPaymentOwnerSubLabel(payment: AdminPaymentOrderSummary): string {
  if (payment.user?.displayName && payment.user?.email) return payment.user.email;
  return payment.userId;
}

function getPayerIdentityLabel(payment: AdminPaymentOrderSummary): string | null {
  const payer = payment.payer;
  if (!payer) return null;

  const parts = [
    payer.accountNameMasked,
    payer.accountLast4 ? `****${payer.accountLast4}` : undefined,
  ].filter((part): part is string => Boolean(part));

  return parts.length > 0 ? parts.join(" · ") : null;
}

function getErrorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "errorCode" in error
    ? String(error.errorCode)
    : undefined;
}

export function AdminPaymentsPage() {
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";
  const { setPaymentsPending } = useAdminPendingCounts();
  const isCompact = useIsAdminCompact();

  const [items, setItems] = useState<AdminPaymentOrderSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AdminPaymentOrderSummary["status"] | "all">(
    "all",
  );
  const [operationalScope, setOperationalScope] = useState<AdminOperationalScope>("real");
  const [page, setPage] = useState(1);

  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [manualNote, setManualNote] = useState(
    "Đã đối chiếu giao dịch tiền vào trong cổng thanh toán/ứng dụng ngân hàng.",
  );
  const [evidencePayment, setEvidencePayment] = useState<AdminPaymentOrderSummary | null>(null);
  const [classificationPayment, setClassificationPayment] =
    useState<AdminPaymentOrderSummary | null>(null);
  const [classificationBusy, setClassificationBusy] = useState(false);
  const [classificationError, setClassificationError] = useState<string>();
  const classificationRequestRef = useRef<{ commandKey: string; requestId: string } | null>(null);
  const classificationMutationRef = useRef(0);
  const classificationViewKeyRef = useRef<string | null>(null);
  const loadGenerationRef = useRef(0);
  const currentViewKeyRef = useRef("");

  const handleSearchChange = useCallback((next: string) => {
    setQuery(next);
  }, []);
  useAdminSearch(query, handleSearchChange, "Tìm mã đơn, email, mã giao dịch");

  const loadPayments = useCallback(
    async (
      nextQuery: string,
      nextStatus: AdminPaymentOrderSummary["status"] | "all",
      nextScope: AdminOperationalScope,
      nextPage: number,
    ) => {
      const generation = ++loadGenerationRef.current;
      setLoading(true);
      setError(null);
      try {
        const result = await adminListPaymentOrders({
          q: nextQuery,
          status: nextStatus,
          operationalScope: nextScope,
          page: nextPage,
          limit: 30,
        });
        if (generation !== loadGenerationRef.current) return;
        const boundedPages = Math.max(1, result.totalPages);
        if (nextPage > boundedPages) {
          setPage(boundedPages);
          return;
        }
        setItems(result.items.map(normalizePaymentOperationalClassification));
        setTotal(result.total);
        setTotalPages(boundedPages);
        setHasLoaded(true);
      } catch (err) {
        if (generation !== loadGenerationRef.current) return;
        setError(getErrorMessage(err, "Không thể tải danh sách thanh toán tự động."));
      } finally {
        if (generation === loadGenerationRef.current) setLoading(false);
      }
    },
    [],
  );

  const viewKey = JSON.stringify({ q: debouncedQuery, statusFilter, operationalScope, page });
  currentViewKeyRef.current = viewKey;

  useEffect(() => {
    if (classificationViewKeyRef.current === viewKey) return;
    classificationViewKeyRef.current = viewKey;
    classificationMutationRef.current += 1;
    classificationRequestRef.current = null;
    setClassificationPayment(null);
    setClassificationBusy(false);
    setClassificationError(undefined);
  }, [viewKey]);

  useEffect(() => {
    if (authLoading || userProfileLoading) return;
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    void loadPayments(debouncedQuery, statusFilter, operationalScope, page);
  }, [
    authLoading,
    debouncedQuery,
    isAdmin,
    loadPayments,
    operationalScope,
    page,
    statusFilter,
    user,
    userProfileLoading,
  ]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (query !== debouncedQuery) {
        setDebouncedQuery(query);
        setPage(1);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [debouncedQuery, query]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    let cancelled = false;
    adminListPaymentOrders({ status: "pending", operationalScope: "real", limit: 1 })
      .then((result) => {
        if (!cancelled) setPaymentsPending(result.total || undefined);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      setPaymentsPending(undefined);
    };
  }, [isAdmin, setPaymentsPending, user]);

  const resetToFirstPage = () => setPage(1);

  const openClassification = (payment: AdminPaymentOrderSummary) => {
    classificationMutationRef.current += 1;
    classificationRequestRef.current = null;
    setClassificationError(undefined);
    setClassificationPayment(payment);
  };

  const handleClassification = async (
    payload: Omit<AdminClassificationMutationPayload, "requestId">,
  ) => {
    const payment = classificationPayment;
    if (!payment) return;
    if (payment.operationalClassification.source === "user" && payload.category === "real") {
      setClassificationError(
        "Phân loại tài khoản đang kiểm soát đơn này. Hãy khôi phục tài khoản từ trang Người dùng.",
      );
      return;
    }
    const commandKey = JSON.stringify({
      id: payment.orderId,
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
      const result = await adminClassifyPaymentOrder(payment.orderId, { ...payload, requestId });
      if (
        mutation !== classificationMutationRef.current ||
        classificationPayment?.orderId !== payment.orderId ||
        requestViewKey !== currentViewKeyRef.current
      )
        return;
      if (result.status === "updated" || result.status === "unchanged") {
        await loadPayments(debouncedQuery, statusFilter, operationalScope, page);
        if (
          mutation !== classificationMutationRef.current ||
          requestViewKey !== currentViewKeyRef.current
        )
          return;
        classificationRequestRef.current = null;
        setClassificationPayment(null);
      } else if ((result as { errorCode?: string }).errorCode === "admin_audit_commit_unknown") {
        setClassificationError("Kết quả phân loại chưa rõ. Hãy thử lại cùng yêu cầu này.");
      } else {
        classificationRequestRef.current = null;
        setClassificationError("Không thể phân loại đơn thanh toán. Hãy thử lại.");
      }
    } catch (err) {
      if (
        mutation !== classificationMutationRef.current ||
        requestViewKey !== currentViewKeyRef.current
      )
        return;
      const errorCode = getErrorCode(err);
      if (errorCode === "admin_classification_request_conflict") {
        await loadPayments(debouncedQuery, statusFilter, operationalScope, page);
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
        setClassificationError("Không thể phân loại đơn thanh toán. Hãy thử lại.");
      }
    } finally {
      if (
        mutation === classificationMutationRef.current &&
        requestViewKey === currentViewKeyRef.current
      )
        setClassificationBusy(false);
    }
  };

  const handleManualComplete = (orderId: string) => {
    setPendingOrderId(orderId);
    setManualNote("Đã đối chiếu giao dịch tiền vào trong cổng thanh toán/ứng dụng ngân hàng.");
  };

  const confirmManualComplete = async () => {
    if (!pendingOrderId) return;
    setBusyOrderId(pendingOrderId);
    try {
      const result = await adminCompletePaymentOrderManually(pendingOrderId, {
        manualCompletionNote: manualNote.trim() || undefined,
      });
      toast.success(`Đã mở Plus cho đơn ${result.orderId}.`);
      setPendingOrderId(null);
      setManualNote("Đã đối chiếu giao dịch tiền vào trong cổng thanh toán/ứng dụng ngân hàng.");
      void loadPayments(debouncedQuery, statusFilter, operationalScope, page);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể hoàn tất đơn thanh toán."));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleReconcilePayerSource = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      const result = await adminReconcilePaymentOrderPayerSource(orderId);
      const reconciledPayment = items.find((payment) => payment.orderId === result.orderId);
      setItems((currentItems) =>
        currentItems.map((payment) =>
          payment.orderId === result.orderId ? { ...payment, payer: result.payer } : payment,
        ),
      );
      if (reconciledPayment && result.payer.source === "reconciliation") {
        setEvidencePayment({ ...reconciledPayment, payer: result.payer });
      }
      toast.success(`Đối chiếu xong: ${PAYER_SOURCE_LABELS[result.payer.classification]}.`, {
        description: getPayerEvidenceDescription(result.payer),
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể đối chiếu nguồn tiền từ PayOS."));
    } finally {
      setBusyOrderId(null);
    }
  };

  // Preserve exact CSV column headers and row format from main.
  const handleExportCsv = () => {
    if (items.length === 0) return;
    const headers = ["Mã đơn", "User", "Gói", "Số tiền", "Trạng thái", "Provider", "Ngày tạo"];
    const rows = items.map((p) => [
      p.orderId,
      p.user?.email || p.user?.displayName || p.userId,
      p.planCode,
      String(p.amount),
      PAYMENT_STATUS_LABELS[p.status] ?? p.status,
      p.provider,
      formatDate(p.createdAt),
    ]);
    downloadCsv(`payments-${new Date().toISOString().slice(0, 10)}`, headers, rows);
    toast.success(`Đã xuất ${items.length} đơn thanh toán.`);
  };

  const initialLoadFailed = Boolean(error) && !hasLoaded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Thanh toán"
        description="Đối chiếu giao dịch Plus"
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:flex-none"
              disabled={loading || items.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Xuất CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:flex-none"
              disabled={loading}
              onClick={() => void loadPayments(debouncedQuery, statusFilter, operationalScope, page)}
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
          summary={
            <div>
              <p className="font-semibold">Không tải được dữ liệu thanh toán</p>
              <p className="mt-1 font-normal">{error}</p>
            </div>
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadPayments(debouncedQuery, statusFilter, operationalScope, page)}
            >
              Thử lại
            </Button>
          }
        />
      ) : null}

      <AdminToolbar
        label="Bộ lọc thanh toán"
        meta={
          hasLoaded
            ? `Hiển thị ${items.length.toLocaleString("vi-VN")} / ${total.toLocaleString("vi-VN")} đơn`
            : undefined
        }
      >
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lọc nhanh theo trạng thái">
          {PAYMENT_STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            const label = status === "all" ? "Tất cả" : PAYMENT_STATUS_LABELS[status];
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  resetToFirstPage();
                  setStatusFilter(status);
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

        <div className="relative w-full sm:max-w-xs md:hidden">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Tìm kiếm thanh toán"
            autoComplete="off"
            placeholder="Tìm mã đơn, email, mã giao dịch"
            value={query}
            onChange={(event) => handleSearchChange(event.target.value)}
            className={`${adminInput} pl-10`}
          />
        </div>

        <div className="w-full sm:w-48">
          <AdminOperationalScopeFilter
            value={operationalScope}
            onChange={(scope) => {
              resetToFirstPage();
              setOperationalScope(scope);
            }}
          />
        </div>
      </AdminToolbar>

      {/* Info callout matching mockup .note */}
      <div className="flex items-start gap-3 rounded-xl bg-app-accent-soft px-4 py-3.5 text-[15px] text-app-ink">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
        <p>
          Chỉ mở Plus thủ công sau khi đã thấy tiền trong cổng thanh toán hoặc ứng dụng ngân hàng.
          {query ? <span className="ml-1 text-app-ink-muted">Đang lọc theo "{query}".</span> : null}
        </p>
      </div>

      {initialLoadFailed ? null : (
        <AdminDataPanel title="Danh sách thanh toán tự động" visuallyHiddenTitle busy={loading}>
          {loading && items.length === 0 ? (
          <div className="flex min-h-[36vh] items-center justify-center" role="status">
            <Loader2
              className="h-6 w-6 animate-spin text-app-ink-muted motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="sr-only">Đang tải thanh toán</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <AdminEmptyState
              icon={CreditCard}
              title="Không có đơn thanh toán phù hợp"
              description="Thử thay đổi bộ lọc hoặc xóa từ khóa tìm kiếm."
            />
          </div>
        ) : isCompact ? (
          /* Mobile card list */
          <ul className="divide-y divide-app-line">
            {items.map((payment) => {
              const canComplete =
                payment.status === "pending" ||
                payment.status === "expired" ||
                payment.status === "failed";
              const canReconcilePayerSource =
                payment.status === "completed" && payment.provider.toLowerCase() === "payos";
              const payerSource = payment.payer?.classification ?? "unknown";
              const payerIdentityLabel = getPayerIdentityLabel(payment);

              return (
                <li key={payment.orderId} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-app-ink">
                        {getPaymentOwnerLabel(payment)}
                      </p>
                      <p className="truncate text-sm text-app-ink-muted">
                        {getPaymentOwnerSubLabel(payment)}
                      </p>
                    </div>
                    <AdminStatusBadge tone={PAYMENT_STATUS_TONES[payment.status]}>
                      {PAYMENT_STATUS_LABELS[payment.status]}
                    </AdminStatusBadge>
                  </div>

                  <dl className="space-y-1.5 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Mã đơn</dt>
                      <dd className="min-w-0 text-right">
                        <span className="block font-mono font-semibold text-app-ink">
                          {payment.orderId}
                        </span>
                        <span className="block text-xs text-app-ink-muted">
                          {formatDate(payment.createdAt)}
                        </span>
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Số tiền</dt>
                      <dd className="font-semibold tabular-nums text-app-ink">
                        {formatVnd(payment.amount)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Nguồn tiền</dt>
                      <dd className="min-w-0 text-right">
                        <span className={`font-semibold ${PAYER_SOURCE_CLASS_NAMES[payerSource]}`}>
                          {PAYER_SOURCE_LABELS[payerSource]}
                        </span>
                        {payment.payer?.bankName ? (
                          <span className="block text-xs text-app-ink-muted">
                            {payment.payer.bankName}
                          </span>
                        ) : null}
                        {payerIdentityLabel ? (
                          <span className="block text-xs text-app-ink-muted">
                            {payerIdentityLabel}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="shrink-0 text-app-ink-muted">Phân loại</dt>
                      <dd className="flex flex-wrap items-center justify-end gap-1.5 text-xs text-app-ink-muted">
                        <AdminOperationalClassificationBadge
                          classification={payment.operationalClassification}
                        />
                        {payment.operationalClassification.source !== "default" ? (
                          <span>
                            {getAdminOperationalClassificationSourceLabel(
                              payment.operationalClassification.source,
                            )}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canComplete ? (
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 rounded-[10px] bg-app-accent px-3.5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                        disabled={busyOrderId === payment.orderId}
                        onClick={() => handleManualComplete(payment.orderId)}
                      >
                        {busyOrderId === payment.orderId ? (
                          <Loader2
                            className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                        ) : null}
                        Mở Plus thủ công
                      </Button>
                    ) : null}
                    {canReconcilePayerSource ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                        disabled={busyOrderId === payment.orderId}
                        onClick={() => void handleReconcilePayerSource(payment.orderId)}
                      >
                        {busyOrderId === payment.orderId ? (
                          <Loader2
                            className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                        ) : null}
                        Đối chiếu PayOS
                      </Button>
                    ) : null}
                    {payment.payer?.source === "reconciliation" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                        onClick={() => setEvidencePayment(payment)}
                      >
                        Xem chứng cứ
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                      disabled={classificationBusy}
                      onClick={() => openClassification(payment)}
                    >
                      Phân loại dữ liệu
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          /* Desktop table matching design-mockup/web/47-admin-thanh-toan.png */
          <Table containerClassName="rounded-none border-0 shadow-none" className="text-[15px]">
            <TableCaption className="sr-only">Danh sách thanh toán tự động</TableCaption>
            <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
              <TableRow className="border-app-line hover:bg-transparent">
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Người dùng
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Mã đơn
                </TableHead>
                <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                  Số tiền
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Nguồn tiền
                </TableHead>
                <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                  Trạng thái
                </TableHead>
                <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                  Hành động
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-app-line">
              {items.map((payment) => {
                const canComplete =
                  payment.status === "pending" ||
                  payment.status === "expired" ||
                  payment.status === "failed";
                const canReconcilePayerSource =
                  payment.status === "completed" && payment.provider.toLowerCase() === "payos";
                const payerSource = payment.payer?.classification ?? "unknown";
                const payerIdentityLabel = getPayerIdentityLabel(payment);

                return (
                  <TableRow key={payment.orderId} className="border-app-line hover:bg-app-bg-subtle/40">
                    <TableCell className="align-top">
                      <p className="truncate font-semibold text-app-ink">
                        {getPaymentOwnerLabel(payment)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-app-ink-muted">
                        {getPaymentOwnerSubLabel(payment)}
                      </p>
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="font-mono text-sm font-semibold text-app-ink">
                        {payment.orderId}
                      </p>
                      <p className="mt-0.5 text-xs text-app-ink-muted">
                        {formatDate(payment.createdAt)}
                      </p>
                      {payment.cassoTransactionId ? (
                        <p className="mt-0.5 truncate font-mono text-xs text-app-ink-muted">
                          GD: {payment.cassoTransactionId}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right align-top">
                      <p className="font-semibold tabular-nums text-app-ink">
                        {formatVnd(payment.amount)}
                      </p>
                      <p className="mt-0.5 text-xs text-app-ink-muted">
                        {payment.bankName ?? "Cổng thanh toán"}
                      </p>
                    </TableCell>
                    <TableCell className="align-top">
                      <p className={`text-sm font-semibold ${PAYER_SOURCE_CLASS_NAMES[payerSource]}`}>
                        {PAYER_SOURCE_LABELS[payerSource]}
                      </p>
                      {payment.payer?.bankName ? (
                        <p className="mt-0.5 text-xs font-medium text-app-ink">
                          {payment.payer.bankName}
                        </p>
                      ) : null}
                      {payerIdentityLabel ? (
                        <p className="mt-0.5 text-xs text-app-ink-muted">{payerIdentityLabel}</p>
                      ) : null}
                      {payment.payer?.source === "reconciliation" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="mt-2 h-8 rounded-lg border-app-line bg-app-surface px-2.5 text-xs text-app-ink hover:bg-app-bg-subtle"
                          onClick={() => setEvidencePayment(payment)}
                        >
                          Xem chứng cứ
                        </Button>
                      ) : null}
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <AdminStatusBadge tone={PAYMENT_STATUS_TONES[payment.status]}>
                          {PAYMENT_STATUS_LABELS[payment.status]}
                        </AdminStatusBadge>
                        <AdminOperationalClassificationBadge
                          classification={payment.operationalClassification}
                        />
                        {payment.operationalClassification.source !== "default" ? (
                          <p className="text-xs text-app-ink-muted">
                            {getAdminOperationalClassificationSourceLabel(
                              payment.operationalClassification.source,
                            )}
                          </p>
                        ) : null}
                        {payment.manualCompletedBy ? (
                          <p className="text-xs text-app-ink-muted">
                            Mở thủ công: {payment.manualCompletedBy}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right align-top">
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {canComplete ? (
                            <Button
                              type="button"
                              size="sm"
                              className="h-9 rounded-[10px] bg-app-accent px-3.5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                              disabled={busyOrderId === payment.orderId}
                              onClick={() => handleManualComplete(payment.orderId)}
                            >
                              {busyOrderId === payment.orderId ? (
                                <Loader2
                                  className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                                  aria-hidden="true"
                                />
                              ) : null}
                              Mở Plus thủ công
                            </Button>
                          ) : null}
                          {canReconcilePayerSource ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
                              disabled={busyOrderId === payment.orderId}
                              onClick={() => void handleReconcilePayerSource(payment.orderId)}
                            >
                              {busyOrderId === payment.orderId ? (
                                <Loader2
                                  className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                                  aria-hidden="true"
                                />
                              ) : null}
                              Đối chiếu PayOS
                            </Button>
                          ) : null}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                          disabled={classificationBusy}
                          onClick={() => openClassification(payment)}
                        >
                          Phân loại dữ liệu
                        </Button>
                        {!canComplete && !canReconcilePayerSource ? (
                          <span className="text-xs text-app-ink-muted">Đã xử lý</span>
                        ) : null}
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
          itemLabel="thanh toán"
          onPageChange={setPage}
        />
      ) : null}

      <AlertDialog
        open={pendingOrderId !== null}
        onOpenChange={(open) => {
          if (open) return;
          setPendingOrderId(null);
          setManualNote("Đã đối chiếu giao dịch tiền vào trong cổng thanh toán/ứng dụng ngân hàng.");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mở Plus thủ công?</AlertDialogTitle>
            <AlertDialogDescription>
              Đơn <span className="font-mono">{pendingOrderId ?? "—"}</span> sẽ được đánh dấu đã
              nhận tiền. Chỉ xác nhận sau khi đã đối chiếu số tiền trong cổng thanh toán/ứng dụng
              ngân hàng.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2">
            <label htmlFor="manual-payment-note" className="text-sm font-medium text-app-ink-muted">
              Ghi chú đối chiếu
            </label>
            <Textarea
              id="manual-payment-note"
              value={manualNote}
              onChange={(event) => setManualNote(event.target.value)}
              placeholder="Nhập ghi chú đối chiếu giao dịch"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyOrderId !== null}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={busyOrderId !== null}
              className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              onClick={(event) => {
                event.preventDefault();
                void confirmManualComplete();
              }}
            >
              {busyOrderId !== null ? "Đang mở Plus…" : "Xác nhận mở Plus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AdminOperationalClassificationDialog
        open={classificationPayment !== null}
        targetType="payment_order"
        targetLabel={classificationPayment?.orderId ?? "đơn thanh toán"}
        initialCategory={classificationPayment?.operationalClassification.effectiveCategory ?? "real"}
        initialReason={getEditableOperationalReason(
          classificationPayment?.operationalClassification.reason,
        )}
        initialNote={classificationPayment?.operationalClassification.note}
        pending={classificationBusy}
        error={classificationError}
        disableRealCategory={
          classificationPayment?.operationalClassification.source === "user" &&
          classificationPayment.operationalClassification.effectiveCategory !== "real"
        }
        disabledRealCategoryReason="Phân loại tài khoản đang kiểm soát đơn này. Hãy khôi phục tài khoản từ trang Người dùng."
        onOpenChange={(open) => {
          if (!open && !classificationBusy) {
            classificationMutationRef.current += 1;
            classificationRequestRef.current = null;
            setClassificationPayment(null);
            setClassificationError(undefined);
          }
        }}
        onConfirm={handleClassification}
      />

      <AdminPaymentPayerEvidenceDialog
        open={evidencePayment !== null}
        payer={evidencePayment?.payer ?? null}
        onOpenChange={(open) => !open && setEvidencePayment(null)}
      />
    </div>
  );
}

export default AdminPaymentsPage;
