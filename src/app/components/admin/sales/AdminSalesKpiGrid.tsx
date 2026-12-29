import type { AdminSalesReportResult } from "@/services/adminService";

import { adminSurface } from "../tokens";
import { formatVnd } from "../utils";

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${millions.toLocaleString("vi-VN", {
      minimumFractionDigits: millions >= 100 ? 0 : 1,
      maximumFractionDigits: 2,
    })} tr`;
  }
  return formatVnd(value);
}

export function AdminSalesKpiGrid({ summary }: { summary: AdminSalesReportResult["summary"] }) {
  const stats = [
    {
      label: "Doanh thu thuần",
      value: formatCompactVnd(summary.netRevenueVnd),
      fullValue: formatVnd(summary.netRevenueVnd),
      detail: "Sau khi hoàn tiền",
    },
    {
      label: "Doanh thu gộp",
      value: formatCompactVnd(summary.grossRevenueVnd),
      fullValue: formatVnd(summary.grossRevenueVnd),
      detail: `${summary.successfulTransactions.toLocaleString("vi-VN")} giao dịch`,
    },
    {
      label: "Người dùng trả phí",
      value: summary.uniquePaidUsers.toLocaleString("vi-VN"),
      detail: "Khách hàng duy nhất",
    },
    {
      label: "Đã hoàn tiền",
      value: formatVnd(summary.refundedAmountVnd),
      detail: "Tổng tiền hoàn",
    },
    {
      label: "Giao dịch thành công",
      value: summary.successfulTransactions.toLocaleString("vi-VN"),
      detail: "Đã xác nhận",
    },
    {
      label: "Chờ duyệt",
      value: summary.pendingReviews.toLocaleString("vi-VN"),
      detail: "Giao dịch chờ duyệt KPI",
    },
  ];

  const borderClasses = [
    "",
    "border-l border-app-line",
    "border-t border-app-line lg:border-t-0 lg:border-l",
    "border-l border-t border-app-line lg:border-l-0",
    "border-t border-app-line lg:border-l",
    "border-l border-t border-app-line",
  ];

  return (
    <section
      aria-label="Chỉ số bán hàng hiệu lực"
      className={`${adminSurface.card} grid grid-cols-2 overflow-hidden lg:grid-cols-3`}
    >
      {stats.map((stat, index) => (
        <div key={stat.label} className={`p-4 sm:p-5 ${borderClasses[index] ?? ""}`}>
          <p
            className="font-serif text-[22px] font-bold leading-tight text-app-ink tabular-nums sm:text-[26px]"
            title={stat.fullValue}
          >
            {stat.value}
          </p>
          <p className="mt-1 text-[15px] font-medium text-app-ink">{stat.label}</p>
          <p className="mt-0.5 text-xs text-app-ink-muted sm:text-sm">{stat.detail}</p>
        </div>
      ))}
    </section>
  );
}
