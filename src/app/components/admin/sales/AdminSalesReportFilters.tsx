import type { AdminSalesKpiStatus } from "@/services/adminService";

import { Input } from "../../ui/input";
import { AdminToolbar } from "../AdminToolbar";
import { adminInput } from "../tokens";

export type SalesRangePreset = "7d" | "30d" | "custom";

export interface SalesReportUrlState {
  range: SalesRangePreset;
  from: string;
  to: string;
  provider: "all" | "payos" | "casso";
  kpiStatus: AdminSalesKpiStatus;
  page: number;
}

const REPORT_TIMEZONE = "Asia/Ho_Chi_Minh";
const RANGE_VALUES: SalesRangePreset[] = ["7d", "30d", "custom"];
const STATUS_VALUES: AdminSalesKpiStatus[] = ["pending", "included", "excluded"];

function vietnamDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: REPORT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function subtractVietnamDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00+07:00`);
  date.setUTCDate(date.getUTCDate() - days);
  return vietnamDateKey(date);
}

function presetDates(range: Exclude<SalesRangePreset, "custom">, now: Date) {
  const to = vietnamDateKey(now);
  return { from: subtractVietnamDays(to, range === "7d" ? 6 : 29), to };
}

export function getDefaultSalesReportUrlState(now = new Date()): SalesReportUrlState {
  const dates = presetDates("30d", now);
  return { range: "30d", ...dates, provider: "all", kpiStatus: "pending", page: 1 };
}

export function parseSalesReportUrlState(
  params: URLSearchParams,
  now = new Date(),
): SalesReportUrlState {
  const requestedRange = params.get("range") as SalesRangePreset | null;
  const range = requestedRange && RANGE_VALUES.includes(requestedRange) ? requestedRange : "30d";
  const dates =
    range === "custom"
      ? { from: params.get("from") ?? "", to: params.get("to") ?? "" }
      : {
          from: params.get("from") ?? presetDates(range, now).from,
          to: params.get("to") ?? presetDates(range, now).to,
        };
  const providerValue = params.get("provider");
  const provider = providerValue === "payos" || providerValue === "casso" ? providerValue : "all";
  const statusValue = params.get("status") as AdminSalesKpiStatus | null;
  const kpiStatus = statusValue && STATUS_VALUES.includes(statusValue) ? statusValue : "pending";
  const pageValue = Number(params.get("page"));
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  return { range, ...dates, provider, kpiStatus, page };
}

export function validateSalesReportUrlState(state: SalesReportUrlState): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.from) || !/^\d{4}-\d{2}-\d{2}$/.test(state.to)) {
    return "Chọn đầy đủ ngày bắt đầu và ngày kết thúc.";
  }
  const fromDate = new Date(`${state.from}T00:00:00+07:00`);
  const toDate = new Date(`${state.to}T00:00:00+07:00`);
  if (vietnamDateKey(fromDate) !== state.from || vietnamDateKey(toDate) !== state.to) {
    return "Ngày báo cáo không hợp lệ.";
  }
  if (state.from > state.to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  const rangeDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1;
  if (rangeDays > 366) return "Khoảng báo cáo tối đa là 366 ngày.";
  return null;
}

export function AdminSalesReportFilters({
  value,
  availableProviders,
  onChange,
}: {
  value: SalesReportUrlState;
  availableProviders: Array<"payos" | "casso">;
  onChange(next: SalesReportUrlState): void;
}) {
  const setRange = (range: SalesRangePreset) => {
    const dates =
      range === "custom" ? { from: value.from, to: value.to } : presetDates(range, new Date());
    onChange({ ...value, range, ...dates, page: 1 });
  };

  return (
    <AdminToolbar label="Bộ lọc báo cáo kinh doanh" className="items-stretch lg:items-end">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Khoảng thời gian</legend>
        {(
          [
            ["7d", "7 ngày"],
            ["30d", "30 ngày"],
            ["custom", "Tùy chỉnh"],
          ] as const
        ).map(([range, label]) => {
          const active = value.range === range;
          return (
            <button
              key={range}
              type="button"
              aria-pressed={active}
              onClick={() => setRange(range)}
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
      </fieldset>

      <div className="flex flex-wrap items-end gap-2.5 sm:ml-auto">
        <label
          htmlFor="sales-report-from"
          className="grid min-w-[140px] flex-1 gap-1 text-xs font-medium text-app-ink-muted sm:flex-none"
        >
          Từ ngày
          <Input
            id="sales-report-from"
            type="date"
            className={`${adminInput} h-10`}
            value={value.from}
            disabled={value.range !== "custom"}
            onChange={(event) => onChange({ ...value, from: event.target.value, page: 1 })}
          />
        </label>
        <label
          htmlFor="sales-report-to"
          className="grid min-w-[140px] flex-1 gap-1 text-xs font-medium text-app-ink-muted sm:flex-none"
        >
          Đến ngày
          <Input
            id="sales-report-to"
            type="date"
            className={`${adminInput} h-10`}
            value={value.to}
            disabled={value.range !== "custom"}
            onChange={(event) => onChange({ ...value, to: event.target.value, page: 1 })}
          />
        </label>
        <div className="grid min-w-[150px] flex-1 gap-1 sm:flex-none">
          <span aria-hidden="true" className="text-xs font-medium text-app-ink-muted">
            Cổng thanh toán
          </span>
          <label htmlFor="sales-report-provider" className="sr-only">
            Provider
          </label>
          <select
            id="sales-report-provider"
            value={value.provider}
            className="h-10 min-w-[164px] rounded-xl border border-app-line bg-app-surface pl-3 pr-8 text-sm text-app-ink"
            onChange={(event) =>
              onChange({
                ...value,
                provider: event.target.value as SalesReportUrlState["provider"],
                page: 1,
              })
            }
          >
            <option value="all">Tất cả cổng</option>
            {availableProviders.map((provider) => (
              <option key={provider} value={provider}>
                {provider === "payos" ? "PayOS" : provider === "casso" ? "Casso" : provider}
              </option>
            ))}
          </select>
        </div>
      </div>
    </AdminToolbar>
  );
}
