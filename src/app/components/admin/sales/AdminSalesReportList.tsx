import type { AdminSalesReportRow } from "@/services/adminService";

import { Button } from "../../ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/table";
import {
  AdminOperationalClassificationBadge,
  getAdminOperationalClassificationSourceLabel,
} from "../AdminOperationalClassificationBadge";
import { AdminStatusBadge } from "../AdminStatusBadge";
import { formatDate, formatVnd } from "../utils";

interface AdminSalesReportListProps {
  items: AdminSalesReportRow[];
  busyOrderId: string | null;
  onReview(item: AdminSalesReportRow): void;
  onReconcile(orderId: string): void;
  onViewEvidence(item: AdminSalesReportRow): void;
}

const SALES_STATUS_LABELS = {
  pending: "Chờ duyệt",
  included: "Được tính KPI",
  excluded: "Không tính KPI",
} as const;

const PAYER_SOURCE_LABELS = {
  internal: "Nội bộ",
  external: "Nguồn ngoài",
  unknown: "Chưa rõ nguồn",
} as const;

function SalesKpiStatus({ item }: { item: AdminSalesReportRow }) {
  const classification = item.operationalClassification ?? {
    effectiveCategory: "real",
    source: "default" as const,
  };
  const effectiveKpiStatus = item.effectiveKpiStatus ?? item.reporting.kpiStatus;
  const excludedByClassification =
    effectiveKpiStatus === "excluded" && classification.effectiveCategory !== "real";

  return (
    <div className="space-y-1 text-xs">
      <p className="font-medium text-app-ink">Đã duyệt: {SALES_STATUS_LABELS[item.reporting.kpiStatus]}</p>
      {item.reporting.kpiStatus !== effectiveKpiStatus ? (
        <p className="text-app-status-warning">Hiệu lực: Đã loại theo tài khoản</p>
      ) : null}
      {excludedByClassification ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <AdminOperationalClassificationBadge classification={classification} />
          <p className="text-app-ink-muted">
            {getAdminOperationalClassificationSourceLabel(classification.source)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function SalesActions({
  item,
  busyOrderId,
  onReview,
  onReconcile,
  onViewEvidence,
}: Omit<AdminSalesReportListProps, "items"> & { item: AdminSalesReportRow }) {
  const hasEvidence = item.payer?.source === "reconciliation";
  const canReconcile = item.provider === "payos" && !hasEvidence;

  return (
    <div className="flex flex-wrap items-center gap-2 md:justify-end">
      {canReconcile ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
          onClick={() => onReconcile(item.orderId)}
          disabled={busyOrderId !== null}
        >
          {busyOrderId === item.orderId ? "Đang đối chiếu..." : "Đối chiếu PayOS"}
        </Button>
      ) : null}
      {hasEvidence ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 rounded-[10px] border-app-line bg-app-surface px-3 text-app-ink hover:bg-app-bg-subtle"
          onClick={() => onViewEvidence(item)}
          disabled={busyOrderId !== null}
        >
          Xem chứng cứ
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        className="h-9 rounded-[10px] bg-app-accent px-3.5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
        onClick={() => onReview(item)}
        disabled={busyOrderId !== null}
      >
        Duyệt KPI {item.orderId}
      </Button>
    </div>
  );
}

export function AdminSalesReportList({
  items,
  busyOrderId,
  onReview,
  onReconcile,
  onViewEvidence,
}: AdminSalesReportListProps) {
  return (
    <>
      <div className="hidden md:block" data-testid="sales-report-desktop-table">
        <Table containerClassName="rounded-none border-0 shadow-none" className="text-[15px]">
          <TableCaption className="sr-only">Giao dịch trong báo cáo kinh doanh</TableCaption>
          <TableHeader className="bg-app-bg-subtle/80 [&_tr]:border-b [&_tr]:border-app-line">
            <TableRow className="border-app-line hover:bg-transparent">
              <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                Khách
              </TableHead>
              <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                Giao dịch
              </TableHead>
              <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                Số tiền
              </TableHead>
              <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                Đối chiếu
              </TableHead>
              <TableHead scope="col" className="text-sm font-semibold text-app-ink-muted">
                Trạng thái KPI
              </TableHead>
              <TableHead scope="col" className="text-right text-sm font-semibold text-app-ink-muted">
                Hành động
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-app-line">
            {items.map((item) => {
              const payerKind = item.payer?.classification ?? "unknown";
              return (
                <TableRow key={item.orderId} className="border-app-line hover:bg-app-bg-subtle/40">
                  <TableCell className="align-top">
                    <p className="font-semibold text-app-ink">{item.customerLabelMasked}</p>
                    <p className="text-xs text-app-ink-muted">{item.customerEmailMasked}</p>
                  </TableCell>
                  <TableCell className="align-top">
                    <p className="font-mono text-sm font-semibold text-app-ink">{item.orderId}</p>
                    <p className="text-xs text-app-ink-muted">
                      {item.provider === "payos" ? "PayOS" : item.provider} ·{" "}
                      {item.providerReference ?? "Chưa có mã"}
                    </p>
                    <p className="text-xs text-app-ink-muted">{formatDate(item.completedAt)}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right align-top font-semibold tabular-nums text-app-ink">
                    {formatVnd(item.amountVnd)}
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="flex flex-col items-start gap-1">
                      <AdminStatusBadge
                        tone={
                          payerKind === "external"
                            ? "completed"
                            : payerKind === "internal"
                              ? "pending"
                              : "neutral"
                        }
                      >
                        {PAYER_SOURCE_LABELS[payerKind]}
                      </AdminStatusBadge>
                      <span className="text-xs text-app-ink-muted">
                        {item.refund.status === "completed" ? "Đã hoàn tiền" : "Chưa hoàn tiền"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    <SalesKpiStatus item={item} />
                  </TableCell>
                  <TableCell className="text-right align-top">
                    <SalesActions
                      item={item}
                      busyOrderId={busyOrderId}
                      onReview={onReview}
                      onReconcile={onReconcile}
                      onViewEvidence={onViewEvidence}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile card list matching design-mockup/mobile/48-admin-bao-cao.png */}
      <ul className="divide-y divide-app-line md:hidden" data-testid="sales-report-mobile-list">
        {items.map((item) => {
          const payerKind = item.payer?.classification ?? "unknown";
          return (
            <li key={item.orderId} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-app-ink">{item.customerLabelMasked}</p>
                  <p className="truncate text-sm text-app-ink-muted">{item.customerEmailMasked}</p>
                </div>
                <AdminStatusBadge
                  tone={
                    payerKind === "external"
                      ? "completed"
                      : payerKind === "internal"
                        ? "pending"
                        : "neutral"
                  }
                >
                  {PAYER_SOURCE_LABELS[payerKind]}
                </AdminStatusBadge>
              </div>
              <dl className="space-y-1.5 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-app-ink-muted">Giao dịch</dt>
                  <dd className="min-w-0 text-right">
                    <span className="block font-mono font-semibold text-app-ink">{item.orderId}</span>
                    <span className="block text-xs text-app-ink-muted">
                      {formatDate(item.completedAt)}
                    </span>
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-app-ink-muted">Số tiền</dt>
                  <dd className="font-semibold tabular-nums text-app-ink">
                    {formatVnd(item.amountVnd)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-app-ink-muted">Cổng thanh toán</dt>
                  <dd className="min-w-0 break-all text-right text-app-ink-soft">
                    {item.provider === "payos" ? "PayOS" : item.provider} ·{" "}
                    {item.providerReference ?? "Chưa có mã"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-app-ink-muted">Hoàn tiền</dt>
                  <dd className="text-right text-app-ink-soft">
                    {item.refund.status === "completed" ? "Đã hoàn tiền" : "Chưa hoàn tiền"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-app-ink-muted">Trạng thái KPI</dt>
                  <dd className="text-right">
                    <SalesKpiStatus item={item} />
                  </dd>
                </div>
              </dl>
              <div className="pt-1">
                <SalesActions
                  item={item}
                  busyOrderId={busyOrderId}
                  onReview={onReview}
                  onReconcile={onReconcile}
                  onViewEvidence={onViewEvidence}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
