import { ArrowLeft, Loader2, Shield } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import {
  type AdminOperationalClassificationReason,
  type AdminOperationalClassificationSummary,
  type AdminUserDetail,
  adminClassifyUsers,
  adminGetUserDetail,
  adminUpdateUserRole,
  adminUpdateUserSubscription,
} from "@/services/adminService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminOperationalClassificationBadge } from "../components/admin/AdminOperationalClassificationBadge";
import { AdminOperationalClassificationDialog } from "../components/admin/AdminOperationalClassificationDialog";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
} from "../components/admin/statusMappings";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import {
  ADMIN_LOAD_TIMEOUT_MS,
  formatDate,
  formatPlanLabel,
  formatProviderName,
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
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";

function KvRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-app-line py-2.5 text-[15px] first:border-t-0">
      <span className="shrink-0 text-app-ink-muted">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-app-ink">
        {value || "—"}
      </span>
    </div>
  );
}

const CYCLE_LABELS: Record<string, string> = {
  month: "Hằng tháng",
  monthly: "Hằng tháng",
  year: "Hằng năm",
  yearly: "Hằng năm",
  twelve_week: "12 tuần",
  twelve_weeks: "12 tuần",
};

const SUB_STATUS_LABELS: Record<string, string> = {
  active: "Đang hoạt động",
  trialing: "Dùng thử",
  past_due: "Quá hạn",
  canceled: "Đã hủy",
};

export function AdminUserDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const isCompact = useIsAdminCompact();
  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleUpdating, setRoleUpdating] = useState(false);
  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<"user" | "admin" | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [subUpdating, setSubUpdating] = useState(false);
  const [subConfirmOpen, setSubConfirmOpen] = useState(false);
  const [pendingPlanCode, setPendingPlanCode] = useState<"PLUS" | "FREE" | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [classificationOpen, setClassificationOpen] = useState(false);
  const [classificationBusy, setClassificationBusy] = useState(false);
  const [classificationError, setClassificationError] = useState<string | undefined>();
  const classificationRequestRef = useRef<{ commandKey: string; requestId: string } | null>(null);
  const classificationMutationRef = useRef(0);
  const loadGeneration = useRef(0);
  const currentUidRef = useRef(uid);
  const previousUidRef = useRef(uid);
  currentUidRef.current = uid;

  const load = useCallback(async (requestedUid = currentUidRef.current) => {
    if (!requestedUid) return;
    const generation = ++loadGeneration.current;
    setLoading(true);
    setError(null);
    try {
      const res = await withTimeout(
        adminGetUserDetail(requestedUid),
        ADMIN_LOAD_TIMEOUT_MS,
        "Hết thời gian tải thông tin người dùng.",
      );
      if (generation !== loadGeneration.current || requestedUid !== currentUidRef.current) return;
      setData(res);
    } catch (err) {
      if (generation !== loadGeneration.current || requestedUid !== currentUidRef.current) return;
      setError(getErrorMessage(err, "Không thể tải thông tin người dùng."));
    } finally {
      if (generation === loadGeneration.current && requestedUid === currentUidRef.current)
        setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(uid);
  }, [load, uid]);

  useEffect(() => {
    if (previousUidRef.current === uid) return;
    previousUidRef.current = uid;
    classificationMutationRef.current += 1;
    classificationRequestRef.current = null;
    setClassificationBusy(false);
    setClassificationOpen(false);
    setClassificationError(undefined);
  }, [uid]);

  const handleToggleRole = () => {
    if (!data) return;
    setRoleError(null);
    setPendingRole(data.user.role === "admin" ? "user" : "admin");
    setRoleConfirmOpen(true);
  };

  const handleRoleDialogChange = (open: boolean) => {
    if (roleUpdating) return;
    setRoleConfirmOpen(open);
    if (!open) {
      setPendingRole(null);
      setRoleError(null);
    }
  };

  const handleRoleChange = async () => {
    if (!data || !uid || !pendingRole) return;

    setRoleError(null);
    setRoleUpdating(true);
    try {
      const res = await adminUpdateUserRole(uid, pendingRole);
      setData((prev) => (prev ? { ...prev, user: { ...prev.user, role: res.role } } : prev));
      toast.success(
        `Đã cập nhật vai trò thành ${pendingRole === "admin" ? "Quản trị" : "Người dùng"}.`,
      );
      setRoleConfirmOpen(false);
      setPendingRole(null);
    } catch (err) {
      const message = getErrorMessage(err, "Không thể cập nhật vai trò.");
      setRoleError(message);
      toast.error(message);
    } finally {
      setRoleUpdating(false);
    }
  };

  const handleSubscriptionChange = async () => {
    if (!data || !uid || !pendingPlanCode) return;
    setSubConfirmOpen(false);
    setSubscriptionError(null);
    setSubUpdating(true);
    try {
      const res = await adminUpdateUserSubscription(uid, {
        planCode: pendingPlanCode,
      });
      setData(res);
      toast.success(
        pendingPlanCode === "PLUS" ? "Đã nâng lên gói Plus." : "Đã chuyển về gói Miễn phí.",
      );
    } catch (err) {
      const message = getErrorMessage(err, "Không thể thay đổi gói dịch vụ.");
      setSubscriptionError(message);
      toast.error(message);
    } finally {
      setSubUpdating(false);
      setPendingPlanCode(null);
    }
  };

  const openSubConfirm = (planCode: "PLUS" | "FREE") => {
    setSubscriptionError(null);
    setPendingPlanCode(planCode);
    setSubConfirmOpen(true);
  };

  const handleClassification = async (payload: {
    category: "real" | "test" | "internal";
    reason: AdminOperationalClassificationReason;
    note?: string;
  }) => {
    if (!uid) return;
    const targetUid = uid;
    const commandKey = JSON.stringify({
      uid: targetUid,
      category: payload.category,
      reason: payload.reason,
      note: payload.note?.trim() || null,
    });
    const currentRequest = classificationRequestRef.current;
    const requestId =
      currentRequest?.commandKey === commandKey ? currentRequest.requestId : crypto.randomUUID();
    classificationRequestRef.current = { commandKey, requestId };
    const mutation = ++classificationMutationRef.current;
    setClassificationBusy(true);
    setClassificationError(undefined);
    try {
      const result = await adminClassifyUsers({
        ...payload,
        changes: [{ userUid: targetUid, requestId }],
      });
      if (targetUid !== currentUidRef.current || mutation !== classificationMutationRef.current)
        return;
      const targetResult = result.results.find((item) => item.userUid === targetUid);
      const shouldReload =
        targetResult?.status === "updated" ||
        targetResult?.status === "unchanged" ||
        (targetResult?.status === "failed" && targetResult.errorCode === "idempotency_conflict");
      if (shouldReload) {
        await load();
        if (targetUid !== currentUidRef.current || mutation !== classificationMutationRef.current)
          return;
        classificationRequestRef.current = null;
        setClassificationOpen(false);
        return;
      }
      if (
        targetResult?.status === "failed" &&
        targetResult.errorCode === "admin_audit_commit_unknown"
      ) {
        setClassificationError("Kết quả phân loại chưa rõ. Hãy thử lại cùng yêu cầu này.");
        return;
      }
      classificationRequestRef.current = null;
      setClassificationError("Không thể phân loại người dùng. Hãy kiểm tra lại và thử lại.");
    } catch {
      if (targetUid !== currentUidRef.current || mutation !== classificationMutationRef.current)
        return;
      setClassificationError("Không thể gửi yêu cầu phân loại. Hãy thử lại.");
    } finally {
      if (mutation === classificationMutationRef.current) setClassificationBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20" role="status">
        <Loader2
          className="h-6 w-6 animate-spin text-app-ink-soft motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span className="sr-only">Đang tải thông tin người dùng</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-app-ink-muted hover:text-app-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại danh sách
        </Link>
        <AdminFeedbackBanner
          tone="error"
          summary={error || "Không tìm thấy người dùng."}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              Thử lại
            </Button>
          }
        />
      </div>
    );
  }

  const { user, subscription, goals, paymentOrders, physicalOrders } = data;
  const operationalClassification: AdminOperationalClassificationSummary =
    user.operationalClassification ?? {
      effectiveCategory: "real",
      source: "default",
    };

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <Link
          to="/admin/users"
          aria-label="Quay lại danh sách"
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-app-ink-muted transition-colors hover:text-app-ink motion-reduce:transition-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Người dùng
        </Link>

        <AdminPageHeader
          title={user.displayName || user.email}
          description={user.email}
          actions={
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
              disabled={classificationBusy}
              onClick={() => {
                setClassificationError(undefined);
                setClassificationOpen(true);
              }}
            >
              Phân loại dữ liệu
            </Button>
          }
        />
      </div>

      {subscriptionError ? (
        <AdminFeedbackBanner
          tone="error"
          summary={subscriptionError}
          onDismiss={() => setSubscriptionError(null)}
        />
      ) : null}

      {/* 2-column layout matching design-mockup/web/53-admin-chi-tiet-nguoi-dung.png */}
      <div className="grid items-start gap-7 lg:grid-cols-[1.7fr_1fr]">
        {/* Left column: Payments, Kit orders, Goals */}
        <div className="space-y-7">
          <AdminDataPanel title={`Thanh toán (${paymentOrders.length})`}>
            {paymentOrders.length === 0 ? (
              <p className="px-5 py-6 text-sm text-app-ink-muted">Chưa có giao dịch thanh toán nào.</p>
            ) : isCompact ? (
              <ul className="divide-y divide-app-line">
                {paymentOrders.map((po) => (
                  <li key={po.orderId} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="font-semibold text-app-ink">
                        {po.planCode === "PLUS" ? "Plus" : po.planCode} · {formatVnd(po.amount)}
                      </p>
                      <p className="text-sm text-app-ink-muted">
                        <span className="font-mono text-xs">{po.orderId}</span>,{" "}
                        {formatDate(po.createdAt)}
                      </p>
                    </div>
                    <AdminStatusBadge
                      tone={
                        PAYMENT_STATUS_TONES[po.status as keyof typeof PAYMENT_STATUS_TONES] ??
                        "neutral"
                      }
                    >
                      {PAYMENT_STATUS_LABELS[po.status as keyof typeof PAYMENT_STATUS_LABELS] ??
                        po.status}
                    </AdminStatusBadge>
                  </li>
                ))}
              </ul>
            ) : (
              <Table containerClassName="rounded-none border-0 shadow-none">
                <TableCaption className="sr-only">Lịch sử thanh toán</TableCaption>
                <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
                  <TableRow className="border-app-line hover:bg-transparent">
                    <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                      Mã đơn
                    </TableHead>
                    <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                      Gói
                    </TableHead>
                    <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                      Số tiền
                    </TableHead>
                    <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                      Trạng thái
                    </TableHead>
                    <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                      Ngày tạo
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-app-line">
                  {paymentOrders.map((po) => (
                    <TableRow key={po.orderId} className="border-app-line">
                      <TableCell className="font-mono text-xs font-semibold text-app-ink">
                        {po.orderId}
                      </TableCell>
                      <TableCell className="text-sm text-app-ink">
                        {formatPlanLabel(po.planCode)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-app-ink">
                        {formatVnd(po.amount)}
                      </TableCell>
                      <TableCell>
                        <AdminStatusBadge
                          tone={
                            PAYMENT_STATUS_TONES[po.status as keyof typeof PAYMENT_STATUS_TONES] ??
                            "neutral"
                          }
                        >
                          {PAYMENT_STATUS_LABELS[po.status as keyof typeof PAYMENT_STATUS_LABELS] ??
                            po.status}
                        </AdminStatusBadge>
                      </TableCell>
                      <TableCell className="text-xs text-app-ink-muted">
                        {formatDate(po.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </AdminDataPanel>

          {physicalOrders.length > 0 ? (
            <AdminDataPanel title={`Đơn kit (${physicalOrders.length})`}>
              {isCompact ? (
                <ul className="divide-y divide-app-line">
                  {physicalOrders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/orders/${o.id}`}
                          className="block font-semibold text-app-ink hover:text-app-accent"
                        >
                          {o.fullName} · {formatVnd(o.totalVnd)}
                        </Link>
                        <p className="text-sm text-app-ink-muted">
                          <span className="font-mono text-xs">{o.id}</span> ·{" "}
                          {formatDate(o.createdAt)}
                        </p>
                      </div>
                      <AdminStatusBadge
                        tone={ORDER_STATUS_TONES[o.status as keyof typeof ORDER_STATUS_TONES] ?? "neutral"}
                      >
                        {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ??
                          o.status}
                      </AdminStatusBadge>
                    </li>
                  ))}
                </ul>
              ) : (
                <Table containerClassName="rounded-none border-0 shadow-none">
                  <TableCaption className="sr-only">Đơn hàng vật lý</TableCaption>
                  <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
                    <TableRow className="border-app-line hover:bg-transparent">
                      <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                        Mã đơn
                      </TableHead>
                      <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                        Người nhận
                      </TableHead>
                      <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                        Tổng tiền
                      </TableHead>
                      <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                        Trạng thái
                      </TableHead>
                      <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                        Ngày tạo
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-app-line">
                    {physicalOrders.map((o) => (
                      <TableRow key={o.id} className="border-app-line">
                        <TableCell className="font-mono text-xs font-semibold text-app-ink">
                          <Link to={`/admin/orders/${o.id}`} className="hover:text-app-accent hover:underline">
                            {o.id}
                          </Link>
                        </TableCell>
                        <TableCell className="text-sm text-app-ink">{o.fullName}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-app-ink">
                          {formatVnd(o.totalVnd)}
                        </TableCell>
                        <TableCell>
                          <AdminStatusBadge
                            tone={
                              ORDER_STATUS_TONES[o.status as keyof typeof ORDER_STATUS_TONES] ??
                              "neutral"
                            }
                          >
                            {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ??
                              o.status}
                          </AdminStatusBadge>
                        </TableCell>
                        <TableCell className="text-xs text-app-ink-muted">
                          {formatDate(o.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </AdminDataPanel>
          ) : null}

          <AdminDataPanel title={`Mục tiêu (${goals.length})`}>
            {goals.length === 0 ? (
              <p className="px-5 py-6 text-sm text-app-ink-muted">Chưa có mục tiêu nào.</p>
            ) : (
              <ul className="divide-y divide-app-line">
                {goals.map((goal) => (
                  <li key={goal.id} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-app-ink">{goal.title}</p>
                      <p className="text-sm text-app-ink-muted">
                        {
                          (
                            {
                              Career: "Sự nghiệp",
                              Finance: "Tài chính",
                              Health: "Sức khỏe",
                              Education: "Học tập",
                              Relationships: "Mối quan hệ",
                              Family: "Gia đình",
                              "Personal Growth": "Phát triển bản thân",
                              Recreation: "Giải trí",
                            } as Record<string, string>
                          )[goal.category] ?? goal.category
                        }
                        {goal.readinessScore != null ? ` · Điểm sẵn sàng: ${goal.readinessScore}` : ""}
                      </p>
                    </div>
                    <AdminStatusBadge
                      tone={
                        goal.status === "completed"
                          ? "completed"
                          : goal.status === "active"
                            ? "completed"
                            : "neutral"
                      }
                    >
                      {goal.status === "completed"
                        ? "Hoàn thành"
                        : goal.status === "active"
                          ? "Đang chạy"
                          : goal.status}
                    </AdminStatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </AdminDataPanel>
        </div>

        {/* Right column: Subscription card + Account card */}
        <div className="space-y-6">
          <AdminDataPanel title="Gói dịch vụ" visuallyHiddenTitle contentClassName="space-y-4 p-5 sm:p-6">
            <h3 className="font-serif text-xl font-bold text-app-ink">
              {subscription?.planCode === "PLUS" ? "Gói Plus" : "Gói dịch vụ"}
            </h3>
            {subscription ? (
              <div>
                <KvRow
                  label="Trạng thái"
                  value={SUB_STATUS_LABELS[subscription.status] ?? subscription.status}
                />
                <KvRow
                  label="Chu kỳ"
                  value={
                    subscription.billingCycle
                      ? (CYCLE_LABELS[subscription.billingCycle] ?? subscription.billingCycle)
                      : "—"
                  }
                />
                <KvRow
                  label="Hết hạn"
                  value={subscription.currentPeriodEnd ? formatDate(subscription.currentPeriodEnd) : "—"}
                />
                <KvRow label="Cổng" value={formatProviderName(subscription.provider)} />
              </div>
            ) : (
              <p className="text-sm text-app-ink-muted">Đang dùng gói Miễn phí.</p>
            )}

            {subscription?.planCode === "PLUS" ? (
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full rounded-[10px] border-app-line bg-app-surface text-app-status-error hover:bg-[var(--app-status-error-soft)] hover:text-app-status-error"
                disabled={subUpdating}
                onClick={() => openSubConfirm("FREE")}
              >
                {subUpdating ? (
                  <Loader2
                    className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : null}
                Chuyển về Miễn phí
              </Button>
            ) : (
              <Button
                type="button"
                className="h-10 w-full rounded-[10px] bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                disabled={subUpdating}
                onClick={() => openSubConfirm("PLUS")}
              >
                {subUpdating ? (
                  <Loader2
                    className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : null}
                Nâng lên gói Plus
              </Button>
            )}
          </AdminDataPanel>

          <AdminDataPanel title="Thông tin cá nhân" visuallyHiddenTitle contentClassName="space-y-4 p-5 sm:p-6">
            <h3 className="font-serif text-xl font-bold text-app-ink">Tài khoản</h3>
            <div>
              <KvRow label="Vai trò" value={user.role === "admin" ? "Quản trị" : "Người dùng"} />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-line py-2.5 text-[15px]">
                <span className="shrink-0 text-app-ink-muted">Phân loại vận hành</span>
                <AdminOperationalClassificationBadge classification={operationalClassification} />
              </div>
              <KvRow label="Tham gia" value={formatDate(user.createdAt)} />
              <KvRow
                label="Xong thiết lập"
                value={user.onboardingCompletedAt ? formatDate(user.onboardingCompletedAt) : "Chưa"}
              />
              <KvRow
                label="Đồng ý điều khoản"
                value={user.termsAcceptedAt ? formatDate(user.termsAcceptedAt) : "Chưa"}
              />
              <KvRow label="Ngôn ngữ" value={user.locale} />
              <KvRow
                label="Mã"
                value={<span className="font-mono text-xs">{user.firebaseUid}</span>}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              className="h-10 w-full gap-2 rounded-[10px] border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
              disabled={roleUpdating}
              onClick={handleToggleRole}
            >
              {roleUpdating ? (
                <Loader2
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Shield className="h-4 w-4" aria-hidden="true" />
              )}
              {user.role === "admin" ? "Gỡ quyền quản trị" : "Cấp quyền quản trị"}
            </Button>
          </AdminDataPanel>
        </div>
      </div>

      {/* Role confirmation dialog */}
      <AlertDialog open={roleConfirmOpen} onOpenChange={handleRoleDialogChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingRole === "admin" ? "Cấp quyền quản trị?" : "Gỡ quyền quản trị?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingRole === "admin"
                ? `Xác nhận cấp quyền quản trị cho ${user.email}. Người này sẽ truy cập được các trang quản trị.`
                : `Xác nhận gỡ quyền quản trị của ${user.email}. Người này sẽ mất quyền truy cập quản trị.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {roleError ? <AdminFeedbackBanner tone="error" summary={roleError} /> : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={roleUpdating}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={roleUpdating}
              className={
                pendingRole === "user"
                  ? "bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
                  : "bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              }
              onClick={(event) => {
                event.preventDefault();
                void handleRoleChange();
              }}
            >
              {roleUpdating ? (
                <Loader2
                  className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {pendingRole === "admin" ? "Cấp quyền quản trị" : "Gỡ quyền quản trị"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Subscription confirmation dialog */}
      <AlertDialog
        open={subConfirmOpen}
        onOpenChange={(open) => {
          if (!subUpdating) setSubConfirmOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingPlanCode === "PLUS" ? "Nâng lên gói Plus?" : "Chuyển về gói Miễn phí?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingPlanCode === "PLUS"
                ? `Xác nhận nâng gói cho ${user.email} lên Plus. Người dùng sẽ có quyền truy cập đầy đủ trong 12 tuần.`
                : `Xác nhận chuyển gói của ${user.email} về Miễn phí. Gói Plus hiện tại sẽ bị hủy ngay lập tức. Hành động này không thể hoàn tác.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={subUpdating}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={subUpdating}
              className={
                pendingPlanCode === "FREE"
                  ? "bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
                  : "bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              }
              onClick={() => void handleSubscriptionChange()}
            >
              {subUpdating ? (
                <Loader2
                  className="mr-1 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {pendingPlanCode === "PLUS" ? "Nâng lên Plus" : "Chuyển về Miễn phí"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AdminOperationalClassificationDialog
        open={classificationOpen}
        targetType="user"
        targetLabel={user.displayName || user.email}
        initialCategory={operationalClassification.effectiveCategory}
        initialReason={
          operationalClassification.reason as AdminOperationalClassificationReason | undefined
        }
        initialNote={operationalClassification.note}
        pending={classificationBusy}
        error={classificationError}
        onOpenChange={(open) => {
          if (!classificationBusy) {
            setClassificationOpen(open);
            if (!open) setClassificationError(undefined);
          }
        }}
        onConfirm={handleClassification}
      />
    </div>
  );
}
