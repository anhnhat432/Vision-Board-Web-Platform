import { Download } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import {
  type AdminSalesReportParams,
  type AdminSalesReportResult,
  type AdminSalesReportRow,
  type AdminSalesReviewDecisionPayload,
  adminExportSalesReport,
  adminGetSalesReport,
  adminReconcilePaymentOrderPayerSource,
  adminReviewSalesOrder,
} from "@/services/adminService";

import { AdminDataPanel } from "../components/admin/AdminDataPanel";
import { AdminEmptyState } from "../components/admin/AdminEmptyState";
import { AdminFeedbackBanner } from "../components/admin/AdminFeedbackBanner";
import { AdminPageHeader } from "../components/admin/AdminPageHeader";
import { AdminPagination } from "../components/admin/AdminPagination";
import { AdminPaymentPayerEvidenceDialog } from "../components/admin/AdminPaymentPayerEvidenceDialog";
import { AdminSalesKpiGrid } from "../components/admin/sales/AdminSalesKpiGrid";
import {
  AdminSalesReportFilters,
  type SalesReportUrlState,
  parseSalesReportUrlState,
  validateSalesReportUrlState,
} from "../components/admin/sales/AdminSalesReportFilters";
import { AdminSalesReportList } from "../components/admin/sales/AdminSalesReportList";
import { AdminSalesRevenueChart } from "../components/admin/sales/AdminSalesRevenueChart";
import { AdminSalesReviewDialog } from "../components/admin/sales/AdminSalesReviewDialog";
import { getErrorMessage } from "../components/admin/utils";
import { Button } from "../components/ui/button";

function toSearchParams(state: SalesReportUrlState): URLSearchParams {
  const params = new URLSearchParams();
  params.set("range", state.range);
  params.set("from", state.from);
  params.set("to", state.to);
  if (state.provider !== "all") params.set("provider", state.provider);
  params.set("status", state.kpiStatus);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

function buildReviewCommandKey(
  orderId: string,
  decision: AdminSalesReviewDecisionPayload,
): string {
  return JSON.stringify({
    orderId,
    kpiStatus: decision.kpiStatus,
    exclusionReason: decision.kpiStatus === "excluded" ? decision.exclusionReason ?? null : null,
    reviewNote: decision.reviewNote?.trim().slice(0, 500) || null,
  });
}

export function AdminSalesReportPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [report, setReport] = useState<AdminSalesReportResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewItem, setReviewItem] = useState<AdminSalesReportRow | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [evidenceItem, setEvidenceItem] = useState<AdminSalesReportRow | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const requestGeneration = useRef(0);
  const reviewRequestRef = useRef<{ commandKey: string; reviewRequestId: string } | null>(null);
  const state = useMemo(() => parseSalesReportUrlState(searchParams), [searchParams]);
  const validationError = validateSalesReportUrlState(state);
  const activeParams = useMemo<AdminSalesReportParams>(
    () => ({
      from: state.from,
      to: state.to,
      provider: state.provider,
      kpiStatus: state.kpiStatus,
      page: state.page,
      limit: 20,
    }),
    [state],
  );

  const loadReport = useCallback(async (params: AdminSalesReportParams) => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setLoadError(null);
    setReport(null);
    try {
      const nextReport = await adminGetSalesReport(params);
      if (generation !== requestGeneration.current) return;
      setReport(nextReport);
    } catch (error) {
      if (generation !== requestGeneration.current) return;
      setLoadError(getErrorMessage(error, "Không thể tải báo cáo kinh doanh. Thử lại."));
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (validationError) {
      requestGeneration.current += 1;
      setReport(null);
      setLoadError(null);
      setLoading(false);
      return;
    }
    void loadReport(activeParams);
  }, [activeParams, loadReport, validationError]);

  const updateState = (next: SalesReportUrlState) =>
    setSearchParams(toSearchParams(next), { replace: true });

  const handleReview = async (decision: AdminSalesReviewDecisionPayload) => {
    if (!reviewItem) return;
    const commandKey = buildReviewCommandKey(reviewItem.orderId, decision);
    const current = reviewRequestRef.current;
    const reviewRequestId =
      current?.commandKey === commandKey ? current.reviewRequestId : crypto.randomUUID();
    reviewRequestRef.current = { commandKey, reviewRequestId };
    try {
      setReviewBusy(true);
      setReviewError(null);
      await adminReviewSalesOrder(reviewItem.orderId, { ...decision, reviewRequestId });
      reviewRequestRef.current = null;
      await loadReport(activeParams);
      setReviewItem(null);
      toast.success("Đã cập nhật trạng thái KPI.");
    } catch (error) {
      setReviewError(getErrorMessage(error, "Không thể lưu duyệt KPI. Thử lại."));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleReconcile = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      const result = await adminReconcilePaymentOrderPayerSource(orderId);
      setReport((current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) =>
                item.orderId === orderId ? { ...item, payer: result.payer } : item,
              ),
            }
          : current,
      );
      if (result.payer.source === "reconciliation") {
        const item = report?.items.find((candidate) => candidate.orderId === orderId);
        if (item) setEvidenceItem({ ...item, payer: result.payer });
      }
      toast.success("Đã đối chiếu PayOS.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể đối chiếu PayOS. Thử lại."));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleExport = async () => {
    setExportBusy(true);
    setExportError(null);
    try {
      const exported = await adminExportSalesReport(activeParams);
      const url = URL.createObjectURL(exported.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        exported.filename || `sales-report-${activeParams.from}-to-${activeParams.to}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(getErrorMessage(error, "Không thể xuất báo cáo. Thử lại."));
    } finally {
      setExportBusy(false);
    }
  };

  const noQualifyingSales = report
    ? report.tabCounts.pending + report.tabCounts.included + report.tabCounts.excluded === 0
    : false;
  const tabs = [
    { status: "pending" as const, label: "Chờ duyệt" },
    { status: "included" as const, label: "Được tính KPI" },
    { status: "excluded" as const, label: "Đã loại" },
  ];

  return (
    <div className="space-y-7">
      <AdminPageHeader
        title="Báo cáo kinh doanh"
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-app-line bg-app-surface px-4 text-app-ink hover:bg-app-bg-subtle sm:w-auto"
            disabled={exportBusy}
            onClick={() => void handleExport()}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exportBusy ? "Đang xuất..." : "Xuất CSV"}
          </Button>
        }
      />

      <AdminSalesReportFilters
        value={state}
        availableProviders={report?.availableProviders ?? ["payos", "casso"]}
        onChange={updateState}
      />

      {validationError ? <AdminFeedbackBanner tone="error" summary={validationError} /> : null}
      {loadError ? (
        <AdminFeedbackBanner
          tone="error"
          summary={
            <div>
              <p className="font-semibold">Không tải được báo cáo kinh doanh</p>
              <p className="mt-1 font-normal">{loadError}</p>
            </div>
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadReport(activeParams)}
            >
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
            <Button type="button" variant="outline" size="sm" onClick={() => void handleExport()}>
              Thử xuất lại
            </Button>
          }
          onDismiss={() => setExportError(null)}
          dismissLabel="Đóng lỗi xuất báo cáo"
        />
      ) : null}

      {loading && !report ? (
        <p role="status" className="py-8 text-sm text-app-ink-muted">
          Đang tải báo cáo kinh doanh…
        </p>
      ) : null}

      {report ? (
        <>
          <AdminSalesKpiGrid summary={report.summary} />
          <AdminSalesRevenueChart dailyBuckets={report.dailyBuckets} />

          <AdminDataPanel
            title="Giao dịch trong báo cáo"
            description="Trạng thái KPI hiệu lực sau phân loại tài khoản, duyệt thủ công và hoàn tiền."
            busy={loading}
          >
            <div
              role="tablist"
              aria-label="Trạng thái KPI hiệu lực"
              className="flex flex-wrap gap-2 border-b border-app-line px-4 py-3.5 sm:px-5"
            >
              {tabs.map((tab) => {
                const active = state.kpiStatus === tab.status;
                return (
                  <button
                    key={tab.status}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => updateState({ ...state, kpiStatus: tab.status, page: 1 })}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none ${
                      active
                        ? "border-app-ink bg-app-ink text-app-bg"
                        : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
                    }`}
                  >
                    {tab.label} ({report.tabCounts[tab.status]})
                  </button>
                );
              })}
            </div>

            {noQualifyingSales ? (
              <div className="p-4">
                <AdminEmptyState
                  title="Chưa có giao dịch phù hợp"
                  description="Khoảng ngày và cổng thanh toán hiện tại chưa có giao dịch Plus thực đã hoàn tất."
                />
              </div>
            ) : report.total === 0 ? (
              <div className="p-4">
                <AdminEmptyState
                  title="Không có giao dịch trong trạng thái này"
                  description="Đổi tab hoặc bộ lọc để xem các giao dịch khác."
                />
              </div>
            ) : (
              <AdminSalesReportList
                items={report.items}
                busyOrderId={busyOrderId}
                onReview={(item) => {
                  reviewRequestRef.current = null;
                  setReviewError(null);
                  setReviewItem(item);
                }}
                onReconcile={(orderId) => void handleReconcile(orderId)}
                onViewEvidence={setEvidenceItem}
              />
            )}
          </AdminDataPanel>

          {report.totalPages > 1 ? (
            <AdminPagination
              page={report.page}
              totalPages={report.totalPages}
              disabled={loading}
              itemLabel="báo cáo kinh doanh"
              onPageChange={(nextPage) => updateState({ ...state, page: nextPage })}
            />
          ) : null}
        </>
      ) : null}

      <AdminSalesReviewDialog
        item={reviewItem}
        busy={reviewBusy}
        error={reviewError}
        onOpenChange={(open) => {
          if (!open && !reviewBusy) {
            reviewRequestRef.current = null;
            setReviewItem(null);
          }
        }}
        onConfirm={handleReview}
      />
      <AdminPaymentPayerEvidenceDialog
        open={evidenceItem !== null}
        payer={evidenceItem?.payer ?? null}
        onOpenChange={(open) => {
          if (!open) setEvidenceItem(null);
        }}
      />
    </div>
  );
}
