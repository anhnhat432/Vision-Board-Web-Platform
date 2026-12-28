import { ArrowLeft, CheckCircle2, CircleDot, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import type {
  AdminClassificationMutationPayload,
  AdminOperationalClassificationSummary,
} from "@/services/adminService";
import {
  type AdminApiOrder,
  adminClassifyPhysicalOrder,
  adminGetOrder,
} from "@/services/orderService";
import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import {
  AdminOperationalClassificationBadge,
  getAdminOperationalClassificationSourceLabel,
} from "../components/admin/AdminOperationalClassificationBadge";
import { AdminOperationalClassificationDialog } from "../components/admin/AdminOperationalClassificationDialog";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminStatusBadge } from "../components/admin/AdminStatusBadge";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from "../components/admin/statusMappings";
import { useIsAdminCompact } from "../components/admin/useIsAdminCompact";
import {
  ADMIN_LOAD_TIMEOUT_MS,
  formatDate,
  formatVnd,
  getErrorMessage,
  withTimeout,
} from "../components/admin/utils";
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

function KvRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-app-line py-2.5 text-[15px] first:border-t-0">
      <span className="shrink-0 text-app-ink-muted">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-app-ink">
        {value || "—"}
      </span>
    </div>
  );
}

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

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const isCompact = useIsAdminCompact();
  const [order, setOrder] = useState<AdminApiOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classificationOpen, setClassificationOpen] = useState(false);
  const [classificationBusy, setClassificationBusy] = useState(false);
  const [classificationError, setClassificationError] = useState<string | undefined>();
  const classificationRequestRef = useRef<{ commandKey: string; requestId: string } | null>(null);
  const classificationMutationRef = useRef(0);
  const loadGeneration = useRef(0);
  const currentIdRef = useRef(id);
  const previousIdRef = useRef(id);
  currentIdRef.current = id;

  const load = useCallback(async (requestedId = currentIdRef.current) => {
    if (!requestedId) return;
    const generation = ++loadGeneration.current;
    setLoading(true);
    setError(null);
    try {
      const data = await withTimeout(
        adminGetOrder(requestedId),
        ADMIN_LOAD_TIMEOUT_MS,
        "Hết thời gian tải chi tiết đơn hàng.",
      );
      if (generation !== loadGeneration.current || requestedId !== currentIdRef.current) return;
      setOrder(normalizeOrderOperationalClassification(data));
    } catch (err) {
      if (generation !== loadGeneration.current || requestedId !== currentIdRef.current) return;
      setError(getErrorMessage(err, "Không thể tải chi tiết đơn hàng."));
    } finally {
      if (generation === loadGeneration.current && requestedId === currentIdRef.current)
        setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(id);
  }, [id, load]);

  useEffect(() => {
    if (previousIdRef.current === id) return;
    previousIdRef.current = id;
    classificationMutationRef.current += 1;
    classificationRequestRef.current = null;
    setClassificationBusy(false);
    setClassificationOpen(false);
    setClassificationError(undefined);
  }, [id]);

  const handleClassification = async (
    payload: Omit<AdminClassificationMutationPayload, "requestId">,
  ) => {
    const targetOrder = order;
    const targetId = id;
    if (!targetOrder || !targetId) return;
    if (targetOrder.operationalClassification.source === "user" && payload.category === "real") {
      setClassificationError(
        "Phân loại tài khoản đang kiểm soát đơn này. Hãy khôi phục tài khoản từ trang Người dùng.",
      );
      return;
    }
    const commandKey = JSON.stringify({
      id: targetId,
      ...payload,
      note: payload.note?.trim() || null,
    });
    const current = classificationRequestRef.current;
    const requestId =
      current?.commandKey === commandKey ? current.requestId : crypto.randomUUID();
    classificationRequestRef.current = { commandKey, requestId };
    const mutation = ++classificationMutationRef.current;
    setClassificationBusy(true);
    setClassificationError(undefined);
    try {
      const result = await adminClassifyPhysicalOrder(targetId, { ...payload, requestId });
      if (mutation !== classificationMutationRef.current || targetId !== currentIdRef.current)
        return;
      if (result.status === "updated" || result.status === "unchanged") {
        await load();
        if (mutation !== classificationMutationRef.current || targetId !== currentIdRef.current)
          return;
        classificationRequestRef.current = null;
        setClassificationOpen(false);
      } else {
        classificationRequestRef.current = null;
        setClassificationError("Không thể phân loại đơn in. Hãy thử lại.");
      }
    } catch (err) {
      if (mutation !== classificationMutationRef.current || targetId !== currentIdRef.current)
        return;
      const errorCode = getErrorCode(err);
      if (errorCode === "admin_classification_request_conflict") {
        await load();
        if (mutation !== classificationMutationRef.current || targetId !== currentIdRef.current)
          return;
        setClassificationError("Dữ liệu đã thay đổi. Chi tiết đơn đã được tải lại.");
      } else if (errorCode === "admin_audit_commit_unknown" || !errorCode) {
        setClassificationError("Kết quả phân loại chưa rõ. Hãy thử lại cùng yêu cầu này.");
      } else {
        classificationRequestRef.current = null;
        setClassificationError("Không thể phân loại đơn in. Hãy thử lại.");
      }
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
        <span className="sr-only">Đang tải chi tiết đơn hàng</span>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-app-ink-muted transition-colors hover:text-app-ink motion-reduce:transition-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại danh sách
        </Link>
        <AdminFeedbackBanner
          tone="error"
          summary={error || "Không tìm thấy đơn hàng."}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              Thử lại
            </Button>
          }
        />
      </div>
    );
  }

  const frameLine = order.lines?.find((l) => l.type === "frame");
  const themeLines = order.lines?.filter((l) => l.type === "theme") ?? [];
  const stickerLines = order.lines?.filter((l) => l.type === "sticker") ?? [];
  const visibleLines = [...(frameLine ? [frameLine] : []), ...themeLines, ...stickerLines];
  const shippingAddr = order.shippingAddress;
  const statusHistory = order.statusHistory ?? [];
  const displayOrderCode =
    order.id.length <= 18 ? order.id : order.id.slice(-8).toUpperCase();

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <Link
          to="/admin/orders"
          aria-label="Quay lại danh sách"
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-app-ink-muted transition-colors hover:text-app-ink motion-reduce:transition-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Đơn hàng
        </Link>

        <AdminPageHeader
          title={`Đơn ${displayOrderCode}`}
          description={
            <div className="flex flex-wrap items-center gap-2">
              <AdminStatusBadge tone={ORDER_STATUS_TONES[order.status]}>
                {ORDER_STATUS_LABELS[order.status]}
              </AdminStatusBadge>
              <AdminOperationalClassificationBadge classification={order.operationalClassification} />
              <span className="text-sm text-app-ink-muted">
                · {getAdminOperationalClassificationSourceLabel(order.operationalClassification.source)}
              </span>
              <span className="text-sm text-app-ink-muted">
                · đặt ngày {formatDate(order.createdAt)}
              </span>
            </div>
          }
          actions={
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle"
              disabled={classificationBusy}
              onClick={() => {
                classificationMutationRef.current += 1;
                classificationRequestRef.current = null;
                setClassificationError(undefined);
                setClassificationOpen(true);
              }}
            >
              Phân loại dữ liệu
            </Button>
          }
        />
      </div>

      {/* 2-column layout matching design-mockup/web/46-admin-chi-tiet-don.png */}
      <div className="grid items-start gap-7 lg:grid-cols-[1.7fr_1fr]">
        {/* Left column: Products + Totals + History */}
        <div className="space-y-7">
          <AdminDataPanel title="Sản phẩm trong đơn">
            {isCompact ? (
              <ul className="divide-y divide-app-line">
                {visibleLines.map((line) => (
                  <li
                    key={`${line.type}-${line.itemId}`}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-app-ink">{line.label}</p>
                      <p className="text-sm text-app-ink-muted">
                        {line.type === "frame"
                          ? "Khung"
                          : line.type === "theme"
                            ? "Set ảnh"
                            : "Sticker"}
                        , {line.qty}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums text-app-ink-muted">
                      {formatVnd(line.lineTotalVnd)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Table containerClassName="rounded-none border-0 shadow-none">
                <TableCaption className="sr-only">Sản phẩm trong đơn</TableCaption>
                <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
                  <TableRow className="border-app-line hover:bg-transparent">
                    <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                      Loại
                    </TableHead>
                    <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                      Tên
                    </TableHead>
                    <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                      SL
                    </TableHead>
                    <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                      Đơn giá
                    </TableHead>
                    <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                      Thành tiền
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-app-line">
                  {visibleLines.map((line) => (
                    <TableRow key={`${line.type}-${line.itemId}`} className="border-app-line">
                      <TableCell>
                        <AdminStatusBadge tone="neutral">
                          {line.type === "frame"
                            ? "Khung"
                            : line.type === "theme"
                              ? "Set ảnh"
                              : "Sticker"}
                        </AdminStatusBadge>
                      </TableCell>
                      <TableCell className="font-medium text-app-ink">{line.label}</TableCell>
                      <TableCell className="text-right tabular-nums text-app-ink">
                        {line.qty}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-app-ink-muted">
                        {formatVnd(line.unitPriceVnd)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-app-ink">
                        {formatVnd(line.lineTotalVnd)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            <div className="divide-y divide-app-line border-t border-app-line px-4 sm:px-5">
              <div className="flex items-center justify-between py-3 text-[15px] tabular-nums">
                <span className="text-app-ink-muted">Tạm tính</span>
                <span className="text-app-ink">{formatVnd(order.subtotalVnd ?? 0)}</span>
              </div>
              <div className="flex items-center justify-between py-3 text-[15px] tabular-nums">
                <span className="text-app-ink-muted">Phí giao hàng</span>
                <span className="text-app-ink">{formatVnd(order.shippingVnd ?? 0)}</span>
              </div>
              {order.discount ? (
                <div className="flex items-center justify-between py-3 text-[15px] tabular-nums">
                  <span className="text-app-ink-muted">
                    Giảm giá
                    {order.discount.discountCode ? (
                      <span className="ml-1 font-mono text-xs">
                        ({order.discount.discountCode})
                      </span>
                    ) : null}
                  </span>
                  <span className="font-semibold text-app-accent">
                    -{formatVnd(order.discount.discountAmount)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between py-3.5 tabular-nums">
                <span className="font-semibold text-app-ink">Tổng</span>
                <span className="font-display text-lg font-bold text-app-ink">
                  {formatVnd(order.totalVnd ?? 0)}
                </span>
              </div>
            </div>
          </AdminDataPanel>

          {statusHistory.length > 0 ? (
            <AdminDataPanel title="Lịch sử">
              <ul className="divide-y divide-app-line">
                {statusHistory.map((entry, index) => {
                  const isCurrent = index === statusHistory.length - 1;
                  return (
                    <li
                      key={`${entry.status}-${entry.changedAt}`}
                      className="flex items-center gap-3.5 px-4 py-3.5 sm:px-5"
                    >
                      {isCurrent ? (
                        <CircleDot className="h-5 w-5 shrink-0 text-app-accent" aria-hidden="true" />
                      ) : (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-app-accent"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-app-ink">
                          {ORDER_STATUS_LABELS[entry.status as keyof typeof ORDER_STATUS_LABELS] ??
                            entry.status}
                        </p>
                        <p className="text-sm text-app-ink-muted">
                          {formatDate(entry.changedAt)} ·{" "}
                          {entry.changedBy === "system"
                            ? "hệ thống"
                            : `quản trị (${entry.changedBy.slice(0, 8)})`}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </AdminDataPanel>
          ) : null}
        </div>

        {/* Right column: Shipping/Customer, Notes, Other info */}
        <div className="space-y-6">
          <AdminDataPanel title="Khách hàng" visuallyHiddenTitle contentClassName="space-y-3 p-5 sm:p-6">
            <h3 className="font-display text-xl font-bold text-app-ink">Giao tới</h3>
            <div className="space-y-1 text-[15px] leading-relaxed">
              <p className="font-semibold text-app-ink">{order.fullName}</p>
              <p className="text-app-ink-muted">
                <a href={`tel:${order.phone}`} className="hover:text-app-accent hover:underline">
                  {order.phone || "—"}
                </a>
                {" · "}
                <a href={`mailto:${order.email}`} className="hover:text-app-accent hover:underline">
                  {order.email}
                </a>
              </p>
              <p className="text-app-ink-muted">
                {shippingAddr?.line1 || "—"}
                {shippingAddr?.line2 ? (
                  <>
                    <br />
                    {shippingAddr.line2}
                  </>
                ) : null}
                {shippingAddr?.city ? (
                  <>
                    <br />
                    {shippingAddr.city}
                  </>
                ) : null}
              </p>
            </div>
          </AdminDataPanel>

          {order.note || order.adminNote ? (
            <AdminDataPanel title="Ghi chú" visuallyHiddenTitle contentClassName="space-y-3.5 p-5 sm:p-6">
              <h3 className="font-display text-xl font-bold text-app-ink">Ghi chú</h3>
              {order.note ? (
                <div>
                  <p className="font-semibold text-app-ink">Khách</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-app-ink-muted">
                    {order.note}
                  </p>
                </div>
              ) : null}
              {order.adminNote ? (
                <div>
                  <p className="font-semibold text-app-ink">Nội bộ</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-app-ink-muted">
                    {order.adminNote}
                  </p>
                </div>
              ) : null}
            </AdminDataPanel>
          ) : null}

          <AdminDataPanel title="Thông tin khác" visuallyHiddenTitle contentClassName="space-y-2 p-5 sm:p-6">
            <h3 className="font-display text-xl font-bold text-app-ink">Thông tin khác</h3>
            <div>
              {order.goalSnapshot?.title ? (
                <KvRow label="Mục tiêu" value={order.goalSnapshot.title} />
              ) : null}
              <KvRow
                label="Loại dữ liệu"
                value={getAdminOperationalClassificationSourceLabel(
                  order.operationalClassification.source,
                )}
              />
              <KvRow
                label="Mã đơn"
                value={<span className="font-mono text-xs">{order.id}</span>}
              />
              <KvRow
                label="Mã tài khoản"
                value={<span className="font-mono text-xs">{order.userId}</span>}
              />
              <KvRow label="Ngày tạo" value={formatDate(order.createdAt)} />
              <KvRow label="Cập nhật" value={formatDate(order.updatedAt)} />
              {order.cancelledAt ? (
                <KvRow
                  label="Hủy lúc"
                  value={
                    <span className="text-app-status-error">{formatDate(order.cancelledAt)}</span>
                  }
                />
              ) : null}
              {order.deliveredAt ? (
                <KvRow
                  label="Giao lúc"
                  value={<span className="text-app-accent">{formatDate(order.deliveredAt)}</span>}
                />
              ) : null}
            </div>
          </AdminDataPanel>
        </div>
      </div>

      <AdminOperationalClassificationDialog
        open={classificationOpen}
        targetType="physical_order"
        targetLabel={order.id}
        initialCategory={order.operationalClassification.effectiveCategory}
        initialReason={getEditableOperationalReason(order.operationalClassification.reason)}
        initialNote={order.operationalClassification.note}
        pending={classificationBusy}
        error={classificationError}
        disableRealCategory={
          order.operationalClassification.source === "user" &&
          order.operationalClassification.effectiveCategory !== "real"
        }
        disabledRealCategoryReason="Phân loại tài khoản đang kiểm soát đơn này. Hãy khôi phục tài khoản từ trang Người dùng."
        onOpenChange={(open) => {
          if (!open && !classificationBusy) {
            classificationMutationRef.current += 1;
            classificationRequestRef.current = null;
            setClassificationOpen(false);
            setClassificationError(undefined);
          }
        }}
        onConfirm={handleClassification}
      />
    </div>
  );
}

export default AdminOrderDetailPage;
