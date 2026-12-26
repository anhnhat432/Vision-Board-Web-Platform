const RAW_REFUND_WINDOW_DAYS = Number.parseInt(import.meta.env.VITE_REFUND_WINDOW_DAYS?.trim() || "7", 10);
const RAW_REFUND_MAX_USED_PERCENT = Number.parseInt(import.meta.env.VITE_REFUND_MAX_USED_PERCENT?.trim() || "25", 10);

function getSafePositiveNumber(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const REFUND_POLICY_CONFIG = {
  refundWindowDays: getSafePositiveNumber(RAW_REFUND_WINDOW_DAYS, 7),
  refundMaxUsedPercent: getSafePositiveNumber(RAW_REFUND_MAX_USED_PERCENT, 25),
} as const;
