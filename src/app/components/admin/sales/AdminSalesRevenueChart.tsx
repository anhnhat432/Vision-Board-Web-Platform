import type { AdminSalesReportResult } from "@/services/adminService";

import { adminSurface } from "../tokens";
import { formatVnd } from "../utils";

function formatShortBarValue(vnd: number, useMillionsUnit: boolean): string {
  if (vnd === 0) return "0";
  const sign = vnd < 0 ? "-" : "";
  const abs = Math.abs(vnd);
  if (useMillionsUnit && abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${abs}`;
}

function formatDayMonth(dateIso: string): string {
  const parts = dateIso.split("-");
  if (parts.length === 3) {
    return `${Number(parts[2])}/${Number(parts[1])}`;
  }
  return dateIso.slice(5);
}

export function AdminSalesRevenueChart({
  dailyBuckets,
}: {
  dailyBuckets: AdminSalesReportResult["dailyBuckets"];
}) {
  if (dailyBuckets.length === 0) {
    return (
      <section aria-labelledby="sales-revenue-chart-title" className="space-y-3.5">
        <h2
          id="sales-revenue-chart-title"
          className="font-serif text-[20px] font-bold leading-snug text-app-ink sm:text-[22px]"
        >
          Doanh thu theo ngày
        </h2>
        <p className={`${adminSurface.card} p-6 text-sm text-app-ink-muted`}>
          Chưa có doanh thu được tính KPI trong khoảng này.
        </p>
      </section>
    );
  }

  const maxAbs = Math.max(0, ...dailyBuckets.map((bucket) => Math.abs(bucket.netRevenueVnd)));
  const maxPos = Math.max(0, ...dailyBuckets.map((bucket) => Math.max(0, bucket.netRevenueVnd)));
  const useMillionsUnit = maxAbs >= 1_000_000;
  const maxBarPx = 152;
  const isDense = dailyBuckets.length > 10;

  return (
    <section aria-labelledby="sales-revenue-chart-title" className="space-y-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="sales-revenue-chart-title"
          className="font-serif text-[20px] font-bold leading-snug text-app-ink sm:text-[22px]"
        >
          Doanh thu theo ngày{useMillionsUnit ? ", triệu đồng" : ""}
        </h2>
        <span className="text-xs text-app-ink-muted">Doanh thu thuần sau hoàn tiền</span>
      </div>

      <div className={`${adminSurface.card} p-4 sm:p-6`}>
        <div
          className="overflow-x-auto pb-1"
          role="img"
          aria-label={`Biểu đồ doanh thu theo ngày gồm ${dailyBuckets.length} ngày`}
        >
          <div
            className={`flex items-end ${isDense ? "min-w-[640px] gap-2" : "gap-2 sm:gap-4"}`}
            style={{ minHeight: `${maxBarPx + 58}px` }}
          >
            {dailyBuckets.map((bucket) => {
              const rawValue = bucket.netRevenueVnd;
              const isNegative = rawValue < 0;
              const absValue = Math.abs(rawValue);
              const isPeak = maxPos > 0 && rawValue === maxPos;
              const heightPx =
                maxAbs > 0 && absValue > 0
                  ? Math.max(10, Math.round((absValue / maxAbs) * maxBarPx))
                  : 4;

              return (
                <div
                  key={bucket.date}
                  className="flex min-w-[36px] flex-1 flex-col items-center justify-end gap-2"
                  title={`${bucket.date}: thuần ${formatVnd(bucket.netRevenueVnd)}, gộp ${formatVnd(bucket.grossRevenueVnd)}`}
                >
                  <span
                    className={`text-xs font-semibold tabular-nums sm:text-sm ${
                      isNegative ? "text-app-status-error" : "text-app-ink"
                    }`}
                  >
                    {formatShortBarValue(rawValue, useMillionsUnit)}
                  </span>
                  <div
                    className={`w-full max-w-[72px] rounded-t-[6px] transition-colors duration-150 motion-reduce:transition-none ${
                      rawValue === 0
                        ? "bg-app-line"
                        : isNegative
                          ? "bg-app-status-error/55"
                          : isPeak
                            ? "bg-app-accent"
                            : "bg-app-accent/55"
                    }`}
                    style={{ height: `${heightPx}px` }}
                  />
                  <span className="text-xs tabular-nums text-app-ink-muted sm:text-sm">
                    {formatDayMonth(bucket.date)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>Doanh thu theo ngày</caption>
        <thead>
          <tr>
            <th scope="col">Ngày</th>
            <th scope="col">Doanh thu gộp</th>
            <th scope="col">Hoàn tiền</th>
            <th scope="col">Doanh thu thuần</th>
          </tr>
        </thead>
        <tbody>
          {dailyBuckets.map((bucket) => (
            <tr key={bucket.date}>
              <td>{bucket.date}</td>
              <td>{formatVnd(bucket.grossRevenueVnd)}</td>
              <td>{formatVnd(bucket.refundedAmountVnd)}</td>
              <td>{formatVnd(bucket.netRevenueVnd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
