import type { TwelveWeekManualCloudSyncResult } from "@/features/plan12week/hooks/useTwelveWeekManualCloudSync";

export type SharedSyncDisplayState =
  | "local_import_pending"
  | "email_unverified"
  | "account_unavailable"
  | "syncing"
  | "offline"
  | "error"
  | "pending"
  | "ok"
  | "idle";

export function hasAutoCloudSyncError(lastResult: TwelveWeekManualCloudSyncResult | null | undefined): boolean {
  if (!lastResult) return false;
  return (
    lastResult.status === "error" ||
    lastResult.status === "drain_failed" ||
    lastResult.status === "unsafe" ||
    lastResult.status === "conflict"
  );
}

export interface ResolveSyncDisplayStateInput {
  pauseReason?: string | null;
  emailUnverified?: boolean;
  accountUnavailable?: boolean;
  syncing: boolean;
  online: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastResult: TwelveWeekManualCloudSyncResult | null | undefined;
}

export function resolveSyncDisplayState(input: ResolveSyncDisplayStateInput): SharedSyncDisplayState {
  if (input.pauseReason === "local_import_pending") return "local_import_pending";
  if (input.emailUnverified) return "email_unverified";
  if (input.accountUnavailable) return "account_unavailable";
  if (input.syncing) return "syncing";
  if (!input.online) return "offline";
  if (hasAutoCloudSyncError(input.lastResult)) return "error";
  if (input.pendingCount > 0) return "pending";
  if (input.lastSyncedAt) return "ok";
  return "idle";
}
