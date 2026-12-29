import { Circle, Info, Loader2, RefreshCw, WalletCards } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/auth/AuthContext";
import {
  type AdminRefundRequestSummary,
  adminCompleteRefundRequest,
  adminListRefundRequests,
  adminRejectRefundRequest,
} from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { useAdminPendingCounts } from "../components/admin/AdminPendingCountsContext";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { REFUND_STATUS_LABELS, REFUND_STATUS_TONES } from "../components/admin/statusMappings";
import { adminSurface } from "../components/admin/tokens";
import { formatDate, getErrorMessage } from "../components/admin/utils";
import { REFUND_POLICY_CONFIG } from "../utils/refund-policy-config";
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
import { Textarea } from "../components/ui/textarea";

type RefundActionStatus = Extract<AdminRefundRequestSummary["status"], "completed" | "rejected">;

export function AdminRefundsPage() {
  const { authLoading, user, userProfile, userProfileLoading } = useAuthContext();
  const isAdmin = userProfile?.role === "admin";
  const { setRefundsPending } = useAdminPendingCounts();

  const [items, setItems] = useState<AdminRefundRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [pending, setPending] = useState<{
    request: AdminRefundRequestSummary;
    status: RefundActionStatus;
  } | null>(null);
  const [adminNote, setAdminNote] = useState("");

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminListRefundRequests("pending");
      setItems(result.items);
      setHasLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err, "Không thể tải danh sách yêu cầu hoàn tiền."));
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
    void loadRefunds();
  }, [authLoading, isAdmin, loadRefunds, user, userProfileLoading]);

  useEffect(() => {
    setRefundsPending(items.length || undefined);
    return () => setRefundsPending(undefined);
  }, [items.length, setRefundsPending]);

  const openConfirm = (request: AdminRefundRequestSummary, status: RefundActionStatus) => {
    setActionError(null);
    setPending({ request, status });
    setAdminNote(
      status === "completed"
        ? "Đã chuyển khoản hoàn tiền thủ công."
        : "Không đủ điều kiện hoàn tiền.",
    );
  };

  const confirmResolve = async () => {
    if (!pending) return;
    const { request, status } = pending;
    setBusyId(request.id);
    try {
      const result =
        status === "completed"
          ? await adminCompleteRefundRequest(request.id, {
              adminNote: adminNote.trim() || undefined,
            })
          : await adminRejectRefundRequest(request.id, {
              adminNote: adminNote.trim() || undefined,
            });
      setItems((prev) => prev.filter((item) => item.id !== result.request.id));
      setPending(null);
      setAdminNote("");
      toast.success(
        status === "completed"
          ? `Đã đánh dấu hoàn tiền cho ${request.orderId}.`
          : `Đã từ chối hoàn tiền cho ${request.orderId}.`,
      );
      void loadRefunds();
    } catch (err) {
      setActionError(getErrorMessage(err, "Không thể xử lý yêu cầu hoàn tiền."));
    } finally {
      setBusyId(null);
    }
  };

  const initialLoadFailed = Boolean(error) && !hasLoaded;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Hoàn tiền"
        description={
          initialLoadFailed
            ? undefined
            : items.length > 0
              ? `${items.length} yêu cầu đang chờ`
              : hasLoaded
                ? "Không có yêu cầu hoàn tiền đang chờ"
                : undefined
        }
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:w-auto"
            disabled={loading}
            onClick={() => void loadRefunds()}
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
              <p className="font-semibold">Không tải được yêu cầu hoàn tiền</p>
              <p className="mt-1 font-normal">{error}</p>
            </div>
          }
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void loadRefunds()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {actionError && pending === null ? (
        <AdminFeedbackBanner
          tone="error"
          summary={actionError}
          onDismiss={() => setActionError(null)}
          dismissLabel="Đóng lỗi xử lý hoàn tiền"
        />
      ) : null}

      {initialLoadFailed ? null : (
        <div className="grid items-start gap-7 lg:grid-cols-[1.7fr_1fr]">
          <AdminDataPanel
            title="Yêu cầu hoàn tiền đang chờ"
            visuallyHiddenTitle
            busy={loading}
            contentClassName="border-0 bg-transparent overflow-visible"
          >
            {loading && items.length === 0 ? (
              <div
                className={`${adminSurface.card} flex min-h-[36vh] items-center justify-center`}
                role="status"
              >
                <Loader2
                  className="h-6 w-6 animate-spin text-app-ink-muted motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span className="sr-only">Đang tải yêu cầu hoàn tiền</span>
              </div>
            ) : items.length === 0 ? (
              <AdminEmptyState
                icon={WalletCards}
                title="Không có yêu cầu hoàn tiền"
                description="Khi người dùng gửi yêu cầu hoàn tiền, đơn sẽ xuất hiện ở đây để bạn đối chiếu và xử lý."
              />
            ) : (
              <ul className="space-y-5">
                {items.map((request) => {
                  const primaryEmail = request.userEmail || request.contactEmail;
                  const showSeparateContact =
                    Boolean(request.contactEmail) &&
                    Boolean(request.userEmail) &&
                    request.contactEmail.trim().toLowerCase() !==
                      request.userEmail.trim().toLowerCase();
                  return (
                    <li key={request.id} className={`${adminSurface.card} space-y-4 p-5 sm:p-6`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="font-serif text-xl font-bold text-app-ink sm:text-[22px]">
                            {primaryEmail}
                          </h2>
                          {showSeparateContact ? (
                            <p className="mt-0.5 text-sm text-app-ink-muted">
                              Liên hệ: {request.contactEmail}
                            </p>
                          ) : null}
                        </div>
                    <AdminStatusBadge tone={REFUND_STATUS_TONES[request.status]}>
                      {REFUND_STATUS_LABELS[request.status]}
                    </AdminStatusBadge>
                  </div>

                  <dl className="divide-y divide-app-line text-[15px]">
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-app-ink-muted">Mã đơn</dt>
                      <dd className="font-mono font-semibold text-app-ink">{request.orderId}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-app-ink-muted">Gửi lúc</dt>
                      <dd className="text-right font-medium text-app-ink">
                        {formatDate(request.createdAt)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-app-ink-muted">Lý do</dt>
                      <dd className="min-w-0 break-words text-right font-medium text-app-ink">
                        {request.reason}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-app-ink-muted">Tài khoản nhận</dt>
                      <dd className="min-w-0 break-words text-right font-semibold text-app-ink">
                        {request.refundAccount}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex items-start gap-3 rounded-xl bg-app-accent-soft px-4 py-3 text-sm text-app-ink">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
                    <p>Chuyển khoản xong ở ngân hàng rồi mới bấm “Đã hoàn tiền”.</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Button
                      type="button"
                      className="h-11 flex-1 rounded-xl bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover sm:flex-none"
                      disabled={busyId === request.id}
                      onClick={() => openConfirm(request, "completed")}
                    >
                      {busyId === request.id ? (
                        <Loader2
                          className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                      ) : null}
                      Đã hoàn tiền
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 flex-1 rounded-xl border-app-line bg-app-surface px-5 text-app-status-error hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error sm:flex-none"
                      disabled={busyId === request.id}
                      onClick={() => openConfirm(request, "rejected")}
                    >
                      Từ chối
                    </Button>
                  </div>
                </li>
                  );
                })}
            </ul>
          )}
        </AdminDataPanel>

        {/* Policy checklist from real REFUND_POLICY_CONFIG — neutral icons so checklist is never mistaken for "passed" */}
        <aside className={`${adminSurface.card} space-y-4 p-5 sm:p-6`}>
          <div>
            <h2 className="font-serif text-xl font-bold text-app-ink">Tiêu chí đối chiếu</h2>
            <p className="mt-1 text-sm text-app-ink-muted">
              Kiểm tra trực tiếp theo đơn thanh toán trước khi duyệt hoàn tiền.
            </p>
          </div>
          <ul className="divide-y divide-app-line border-t border-app-line">
            <li className="flex items-start gap-3 py-3.5">
              <Circle className="mt-1 h-4 w-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-ink">
                  Trong {REFUND_POLICY_CONFIG.refundWindowDays} ngày
                </p>
                <p className="text-sm text-app-ink-muted">
                  Tính từ thời điểm đơn Plus được thanh toán thành công
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 py-3.5">
              <Circle className="mt-1 h-4 w-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-ink">
                  Dùng dưới {REFUND_POLICY_CONFIG.refundMaxUsedPercent}% chu kỳ
                </p>
                <p className="text-sm text-app-ink-muted">
                  Đối chiếu tiến độ sử dụng gói của tài khoản yêu cầu
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 py-3.5">
              <Circle className="mt-1 h-4 w-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-ink">Đơn đã thanh toán thật</p>
                <p className="text-sm text-app-ink-muted">
                  Xác minh tiền đã vào tài khoản trên trang Thanh toán
                </p>
              </div>
            </li>
          </ul>
        </aside>
        </div>
      )}

      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (open || busyId !== null) return;
          setPending(null);
          setAdminNote("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.status === "completed"
                ? "Xác nhận đã hoàn tiền?"
                : "Xác nhận từ chối hoàn tiền?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Đơn <span className="font-mono">{pending?.request.orderId ?? "—"}</span> ·{" "}
              {pending?.request.contactEmail ?? "—"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {actionError ? (
            <AdminFeedbackBanner
              tone="error"
              summary={actionError}
              onDismiss={() => setActionError(null)}
              dismissLabel="Đóng lỗi xử lý hoàn tiền"
            />
          ) : null}
          <div className="grid gap-3">
            <div className="rounded-xl bg-app-bg-subtle p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-app-ink-muted">
                Lý do người dùng
              </p>
              <p className="mt-1 text-sm leading-6 text-app-ink-soft">
                {pending?.request.reason ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-app-status-warning/30 bg-[var(--app-status-warning-soft)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-app-status-warning">
                Tài khoản nhận hoàn tiền
              </p>
              <p className="mt-1 break-words text-sm font-medium leading-6 text-app-ink">
                {pending?.request.refundAccount ?? "—"}
              </p>
            </div>
            <div className="grid gap-2">
              <label htmlFor="refund-admin-note" className="text-sm font-medium text-app-ink">
                Ghi chú quản trị
              </label>
              <Textarea
                id="refund-admin-note"
                value={adminNote}
                onChange={(event) => setAdminNote(event.target.value)}
                placeholder="Nhập ghi chú xử lý hoàn tiền"
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyId !== null}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={busyId !== null}
              className={
                pending?.status === "rejected"
                  ? "bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
                  : "bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              }
              onClick={(event) => {
                event.preventDefault();
                void confirmResolve();
              }}
            >
              {busyId !== null
                ? "Đang xử lý…"
                : pending?.status === "completed"
                  ? "Xác nhận đã hoàn tiền"
                  : "Xác nhận từ chối"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default AdminRefundsPage;
