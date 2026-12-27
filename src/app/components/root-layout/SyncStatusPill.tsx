import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  ShieldAlert,
  Upload,
  WifiOff,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import {
  SyncIdleDot,
  SyncOkDot,
  SyncSyncingDot,
} from "@/app/components/illustrations";
import { getLastOutboxSyncSnapshot } from "@/app/utils/production";
import { resolveSyncDisplayState } from "@/app/utils/sync-display-status";
import { useAutoCloudSyncContext } from "@/features/plan12week/hooks/AutoCloudSyncProvider";

// Chỉ dùng cho test/harness (twoDeviceSync.e2e, AutoCloudConflictDialog.test).
// App production tự đồng bộ + auto-resolve LWW, không còn render dialog chọn bản
// nên không có đường dẫn nào dispatch event này trong runtime thực.
export const AUTO_CLOUD_CONFLICT_DIALOG_OPEN_EVENT_NAME =
  "visionboard:auto-cloud-conflict-dialog-open";

type SyncPillState =
  | "syncing"
  | "email_unverified"
  | "offline"
  | "error"
  | "pending"
  | "ok"
  | "idle";

interface SyncStatusPillProps {
  compact?: boolean;
}

function formatRelativeSyncTime(value: string | null): string | null {
  if (!value) return null;

  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return null;

  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return "vừa xong";
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  return `${diffHours} giờ trước`;
}

function getPendingCopy(count: number): string {
  return count > 0
    ? `${count} thay đổi chưa sao lưu`
    : "không có thay đổi chờ đồng bộ";
}

function getTooltip(
  state: SyncPillState,
  relativeTime: string | null,
  pendingCount: number,
  emailUnverifiedMessage?: string,
  errorMessage?: string,
): string {
  if (state === "email_unverified") {
    return emailUnverifiedMessage
      ? `${emailUnverifiedMessage} ${getPendingCopy(pendingCount)}.`
      : `Đã lưu trên thiết bị này. Chưa sao lưu vào tài khoản vì email chưa xác thực; ${getPendingCopy(
          pendingCount,
        )}.`;
  }
  if (state === "syncing")
    return `Đã lưu trên thiết bị này. Đang sao lưu vào tài khoản; ${getPendingCopy(pendingCount)}.`;
  if (state === "offline")
    return `Đã lưu trên thiết bị này. Chưa sao lưu. Sẽ sao lưu vào tài khoản khi có mạng; ${getPendingCopy(
      pendingCount,
    )}.`;
  if (state === "error") {
    return errorMessage
      ? `Lần đồng bộ gần nhất gặp lỗi: ${errorMessage}. Dữ liệu trên thiết bị vẫn an toàn.`
      : `Lần đồng bộ gần nhất gặp lỗi. Dữ liệu trên thiết bị vẫn an toàn; ${getPendingCopy(pendingCount)}.`;
  }
  if (state === "pending")
    return `Đã lưu trên thiết bị này. Chưa sao lưu. Bấm để sao lưu ngay; ${getPendingCopy(pendingCount)}.`;

  const timeCopy = relativeTime
    ? `Đã sao lưu ${relativeTime}`
    : "Chưa có lần sao lưu";
  return `${timeCopy}; ${getPendingCopy(pendingCount)}.`;
}

export function SyncStatusPill({ compact = false }: SyncStatusPillProps) {
  const syncState = useAutoCloudSyncContext();
  const navigate = useNavigate();
  const [lastOutboxSyncSnapshot, setLastOutboxSyncSnapshot] = useState(() =>
    getLastOutboxSyncSnapshot(),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const refreshOutboxSyncSnapshot = () => {
      setLastOutboxSyncSnapshot(getLastOutboxSyncSnapshot());
    };

    window.addEventListener(
      "email-verification:required",
      refreshOutboxSyncSnapshot,
    );
    window.addEventListener("storage", refreshOutboxSyncSnapshot);
    return () => {
      window.removeEventListener(
        "email-verification:required",
        refreshOutboxSyncSnapshot,
      );
      window.removeEventListener("storage", refreshOutboxSyncSnapshot);
    };
  }, []);

  const relativeTime = formatRelativeSyncTime(syncState.lastSyncedAt);
  const syncBlockedByEmailVerification =
    lastOutboxSyncSnapshot?.status === "email_unverified";
  const pendingCountForCopy = syncBlockedByEmailVerification
    ? lastOutboxSyncSnapshot.pendingCount
    : syncState.pendingCount;
  const resolvedSharedState = resolveSyncDisplayState({
    pauseReason: syncState.pauseReason,
    emailUnverified: syncBlockedByEmailVerification,
    syncing: syncState.syncing,
    online: syncState.online,
    pendingCount: syncState.pendingCount,
    lastSyncedAt: syncState.lastSyncedAt,
    lastResult: syncState.lastResult,
  });
  const state: SyncPillState =
    resolvedSharedState === "local_import_pending" || resolvedSharedState === "account_unavailable"
      ? "idle"
      : resolvedSharedState;

  const [showSuccess, setShowSuccess] = useState(false);
  const prevSyncStateRef = useRef<SyncPillState | null>(null);
  const successTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const prevState = prevSyncStateRef.current;
    if (
      (prevState === "syncing" || prevState === "pending") &&
      state === "ok"
    ) {
      setShowSuccess(true);
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current);
      }
      successTimeoutRef.current = window.setTimeout(() => {
        setShowSuccess(false);
      }, 3000);
    }
    prevSyncStateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current);
      }
    };
  }, []);

  const effectiveState =
    (state === "ok" || state === "idle") && showSuccess ? "ok" : state;

  if (effectiveState === "ok" || effectiveState === "idle") {
    if (effectiveState === "ok" && showSuccess) {
      // Allow rendering the success state
    } else {
      return null;
    }
  }

  const tooltip = getTooltip(
    effectiveState,
    relativeTime,
    pendingCountForCopy,
    lastOutboxSyncSnapshot?.message,
    syncState.lastResult?.message,
  );
  const baseClass =
    "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium leading-none transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/30 animate-in fade-in zoom-in-95 duration-200";
  const sizeClass = compact ? "" : "mt-2";

  const config = {
    syncing: {
      dot: <SyncSyncingDot className="h-4 w-4" />,
      icon: <Loader2 className="h-3 w-3 animate-spin" />,
      label: "Đang sao lưu",
      tone: "border-app-line bg-app-accent-soft text-app-accent",
    },
    email_unverified: {
      dot: <SyncIdleDot className="h-4 w-4" />,
      icon: <ShieldAlert className="h-3 w-3" />,
      label: "Email chưa xác thực. Chưa sao lưu",
      tone: "border-app-status-warning/40 bg-[var(--app-status-warning-soft)] text-app-ink",
    },
    offline: {
      dot: <SyncIdleDot className="h-4 w-4" />,
      icon: <WifiOff className="h-3 w-3" />,
      label: "Đã lưu trên thiết bị này. Chưa sao lưu",
      tone: "border-app-line bg-app-surface text-app-ink-soft",
    },
    error: {
      dot: <SyncIdleDot className="h-4 w-4" />,
      icon: <AlertTriangle className="h-3 w-3 text-app-status-error" />,
      label: "Sao lưu gặp lỗi",
      tone: "border-app-status-error/40 bg-[var(--app-status-error-soft)] text-app-status-error",
    },
    pending: {
      dot: <SyncSyncingDot className="h-4 w-4" />,
      icon: <Upload className="h-3 w-3" />,
      label: "Đã lưu trên thiết bị này. Chưa sao lưu",
      tone: "border-app-status-warning/40 bg-[var(--app-status-warning-soft)] text-app-ink",
    },
    ok: {
      dot: <SyncOkDot className="h-4 w-4" />,
      icon: <CheckCircle2 className="h-3 w-3" />,
      label: `Đã sao lưu ${relativeTime ?? "vừa xong"}`,
      tone: "border-app-line bg-app-accent-soft text-app-accent",
    },
    idle: {
      dot: <SyncIdleDot className="h-4 w-4" />,
      icon: <Clock3 className="h-3 w-3" />,
      label: "Chưa sao lưu",
      tone: "border-app-line bg-app-surface text-app-ink-soft",
    },
  } satisfies Record<
    SyncPillState,
    { dot: ReactNode; icon: ReactNode; label: string; tone: string }
  >;

  const handleClick = () => {
    if (effectiveState === "pending" && syncState.online) {
      void syncState.triggerSyncNow();
      return;
    }
    navigate("/settings#account-sync");
  };

  return (
    <button
      type="button"
      className={`${baseClass} ${sizeClass} ${config[effectiveState].tone} cursor-pointer`}
      title={tooltip}
      aria-label={config[effectiveState].label}
      onClick={handleClick}
    >
      {config[effectiveState].dot}
      {config[effectiveState].icon}
      <span className="truncate">{config[effectiveState].label}</span>
      {effectiveState === "pending" && syncState.pendingCount > 0 ? (
        <span className="ml-1 rounded-full bg-app-surface/80 px-1.5 py-0.5 text-xs font-semibold text-app-warm">
          Sao lưu ngay
        </span>
      ) : null}
    </button>
  );
}
