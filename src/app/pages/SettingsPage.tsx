import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  CloudDownload,
  CreditCard,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Upload,
  User2,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { MamArtwork, OwlBadge } from "@/app/components/shared/MascotArtwork";
import { clearMemory } from "@/app/features/assistant/assistantMemory";
import { usePetPreferences } from "@/app/features/pet/usePetPreferences";
import { useAutoCloudSyncContext } from "@/features/plan12week/hooks/AutoCloudSyncProvider";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { deleteAccount, exportAccountData } from "@/services/syncService";
import { LocalDataImportManager } from "../components/LocalDataImportManager";
import { ScreenGuide } from "../components/ScreenGuide";
import { SCREEN_GUIDES } from "../components/screen-guides";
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
import { Switch } from "../components/ui/switch";
import { cn } from "../components/ui/utils";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { useTheme } from "../hooks/useTheme";
import { isDemoMode } from "../utils/app-mode";
import { resolveSyncDisplayState } from "../utils/sync-display-status";
import { formatBillingExpiryDate, getBillingExpiryInfo } from "../utils/billing-expiry";
import { downloadLocalUserDataBackup } from "../utils/local-data-backup";
import {
  getMigrationBackupSnapshots,
  type MigrationBackupSnapshot,
  restoreMigrationBackupSnapshot,
} from "../utils/local-data-migration";
import { getLastOutboxSyncSnapshot, type OutboxSyncSnapshot } from "../utils/production";
import { isSoundEnabled, setSoundEnabled } from "../utils/sound";
import { deleteAllUserData, getUserData, updateAppPreferences } from "../utils/storage";
import { getPlanLabel } from "../utils/twelve-week-premium";

const themeOptions = [
  { value: "system", label: "Theo thiết bị" },
  { value: "light", label: "Sáng" },
  { value: "dark", label: "Tối" },
] as const;

type ClearDataConfirmStep = "review" | "final";
type DeleteAccountConfirmStep = "review" | "final";

function downloadJsonFile(payload: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

function getErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("errorCode" in error)) return null;
  const errorCode = (error as { errorCode?: unknown }).errorCode;
  return typeof errorCode === "string" ? errorCode : null;
}

function formatSyncTime(value: string | null): string {
  if (!value) return "Chưa có lần đồng bộ tài khoản";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa có lần đồng bộ tài khoản";
  return `Lần cuối: ${new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date)}`;
}

function getAccountInitial(label: string): string {
  return label.trim().charAt(0).toUpperCase() || "K";
}

export function SettingsPage() {
  const navigate = useNavigate();
  const [isExportingAccount, setIsExportingAccount] = useState(false);
  const [taskSoundEnabled, setTaskSoundEnabled] = useState(() => isSoundEnabled());
  const [migrationBackups, setMigrationBackups] = useState<MigrationBackupSnapshot[]>(() =>
    getMigrationBackupSnapshots(),
  );
  const [recoverySnapshotKey, setRecoverySnapshotKey] = useState<string | null>(null);
  const [isClearDataDialogOpen, setIsClearDataDialogOpen] = useState(false);
  const [clearDataConfirmStep, setClearDataConfirmStep] = useState<ClearDataConfirmStep>("review");
  const deleteAccountCancelRef = useRef<HTMLButtonElement | null>(null);
  const clearDataCancelRef = useRef<HTMLButtonElement | null>(null);
  const [isClearAssistantMemoryDialogOpen, setIsClearAssistantMemoryDialogOpen] = useState(false);
  const [isDeleteAccountDialogOpen, setIsDeleteAccountDialogOpen] = useState(false);
  const [deleteAccountConfirmStep, setDeleteAccountConfirmStep] = useState<DeleteAccountConfirmStep>("review");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const { theme, setTheme } = useTheme();
  const { preferences: petPreferences, updatePreferences } = usePetPreferences();
  const { isConfigured, user, userProfile, logout } = useAuthContext();
  const autoSyncState = useAutoCloudSyncContext();
  const [lastOutboxSyncSnapshot, setLastOutboxSyncSnapshot] = useState<OutboxSyncSnapshot | null>(() =>
    getLastOutboxSyncSnapshot(),
  );
  const { userData: syncedUserData, reloadUserData } = useSyncedUserData();
  const userData = syncedUserData ?? getUserData();
  const appPreferences = userData.appPreferences;
  const expiryInfo = getBillingExpiryInfo(userData.subscription);
  const shouldShowExpiryNotice =
    userData.subscription?.planCode === "PLUS" && (expiryInfo.isExpiringSoon || expiryInfo.isExpired);

  const accountLabel = userProfile?.displayName || user?.displayName || user?.email || "Khách";
  const accountEmail = userProfile?.email || user?.email || "Chưa đăng nhập";
  const avatarUrl = userProfile?.avatarUrl ?? user?.photoURL ?? null;
  const accountInitial = getAccountInitial(accountLabel);
  const planCode = userData.subscription?.planCode ?? "FREE";
  const planLabel = `Gói ${getPlanLabel(planCode)}`;
  const firstRecoverySnapshot = migrationBackups[0];

  useEffect(() => {
    setMigrationBackups(getMigrationBackupSnapshots());
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const refreshOutboxSyncSnapshot = () => {
      setLastOutboxSyncSnapshot(getLastOutboxSyncSnapshot());
    };

    window.addEventListener("email-verification:required", refreshOutboxSyncSnapshot);
    window.addEventListener("storage", refreshOutboxSyncSnapshot);
    return () => {
      window.removeEventListener("email-verification:required", refreshOutboxSyncSnapshot);
      window.removeEventListener("storage", refreshOutboxSyncSnapshot);
    };
  }, []);

  const handleExport = () => {
    downloadLocalUserDataBackup({
      data: userData,
      filenamePrefix: "dear-our-future-backup",
    });
    toast.success("Đã tải bản sao lưu dữ liệu.");
  };

  const handleAccountExport = async () => {
    if (!isConfigured || !user) {
      toast.error("Bạn cần đăng nhập để xuất dữ liệu tài khoản trên đám mây.");
      return;
    }

    setIsExportingAccount(true);
    try {
      const exported = await exportAccountData();
      const dateSlug = exported.generatedAt.slice(0, 10) || new Date().toISOString().slice(0, 10);
      downloadJsonFile(exported, `dear-our-future-account-export-${dateSlug}.json`);
      toast.success("Đã tải bản xuất dữ liệu tài khoản.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể xuất dữ liệu tài khoản lúc này."));
    } finally {
      setIsExportingAccount(false);
    }
  };

  const handleTaskSoundEnabledChange = (enabled: boolean) => {
    setTaskSoundEnabled(enabled);
    setSoundEnabled(enabled);
  };

  const handlePetAnimationChange = (enabled: boolean) => {
    updatePreferences({ ...petPreferences, animationEnabled: enabled });
    toast.success(enabled ? "Đã bật chuyển động của Mầm." : "Mầm sẽ đứng yên để giảm chuyển động.");
  };

  const handleInAppRemindersChange = (enabled: boolean) => {
    updateAppPreferences({ enableInAppReminders: enabled });
    reloadUserData();
    toast.success(enabled ? "Đã bật nhắc việc trong ứng dụng." : "Đã tắt nhắc việc trong ứng dụng.");
  };

  const handleRestoreMigrationBackup = () => {
    if (!recoverySnapshotKey) return;

    try {
      const restored = restoreMigrationBackupSnapshot(recoverySnapshotKey);
      if (!restored) {
        toast.error("Không tìm thấy bản sao dữ liệu cũ hoặc bản sao đã hỏng.");
        return;
      }

      reloadUserData();
      setMigrationBackups(getMigrationBackupSnapshots());
      setRecoverySnapshotKey(null);
      toast.success("Đã khôi phục dữ liệu cũ.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể khôi phục dữ liệu cũ lúc này."));
    }
  };

  const handleRetrySync = async () => {
    const result = await autoSyncState.triggerSyncNow();
    if (result?.status === "conflict" || result?.status === "unsafe") {
      toast.warning("Có khác biệt giữa thiết bị và tài khoản. Mở thông báo đồng bộ để chọn phiên bản an toàn.");
      return;
    }
    if (result?.status === "error" || result?.status === "drain_failed") {
      toast.error(result.message || "Chưa sao lưu được vào tài khoản. Dữ liệu vẫn được giữ trên thiết bị này.");
      return;
    }
    toast.success("Đã kiểm tra sao lưu tài khoản.");
  };

  const handleClearAssistantMemory = () => {
    clearMemory(user?.uid ?? null);
    toast.success("Đã xóa sạch bộ nhớ của Trợ lý AI.");
  };

  const handleClearDataDialogChange = (open: boolean) => {
    setIsClearDataDialogOpen(open);
    if (!open) setClearDataConfirmStep("review");
  };

  const handleDeleteAccountDialogChange = (open: boolean) => {
    if (isDeletingAccount) return;
    setIsDeleteAccountDialogOpen(open);
    if (!open) setDeleteAccountConfirmStep("review");
  };

  const clearLocalAccountAfterDeletion = async () => {
    try {
      await logout();
    } catch (logoutError) {
      console.error("Không thể đăng xuất sau khi xóa tài khoản:", logoutError);
    }
    deleteAllUserData();
    reloadUserData();
    setIsDeleteAccountDialogOpen(false);
    setDeleteAccountConfirmStep("review");
    navigate("/");
  };

  const handleDeleteAccount = async () => {
    if (!isConfigured || !user) {
      toast.error("Bạn cần đăng nhập để xóa tài khoản.");
      return;
    }

    setIsDeletingAccount(true);
    const toastId = toast.loading("Đang xóa tài khoản...");
    try {
      await deleteAccount();
      await clearLocalAccountAfterDeletion();
      toast.success("Đã gửi yêu cầu xóa tài khoản và xóa dữ liệu trên thiết bị này.", { id: toastId });
    } catch (error) {
      if (getErrorCode(error) === "firebase_account_delete_failed") {
        await clearLocalAccountAfterDeletion();
        toast.warning(
          "Dữ liệu ứng dụng trên tài khoản đã được xóa khỏi server và thiết bị này. Tài khoản đăng nhập chưa gỡ hoàn toàn; vui lòng đăng nhập lại và thử xóa lần nữa hoặc liên hệ hỗ trợ.",
          { id: toastId },
        );
        return;
      }
      toast.error(getErrorMessage(error, "Không thể xóa tài khoản lúc này."), {
        id: toastId,
      });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleClearAllData = async () => {
    setIsClearDataDialogOpen(false);
    setClearDataConfirmStep("review");

    deleteAllUserData();
    reloadUserData();
    toast.success("Đã xóa dữ liệu trên thiết bị này.");
    navigate("/");
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setIsLogoutDialogOpen(false);
      navigate("/");
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể đăng xuất lúc này."));
    } finally {
      setIsLoggingOut(false);
    }
  };

  const syncBlockedByEmailVerification = lastOutboxSyncSnapshot?.status === "email_unverified";
  const syncAccountUnavailableMessage = !isConfigured
    ? "Dữ liệu đang lưu trên thiết bị này. Môi trường hiện tại chưa bật đăng nhập nên chưa có sao lưu tài khoản."
    : !user
      ? "Dữ liệu đang lưu trên thiết bị này. Đăng nhập để sao lưu vào tài khoản và dùng tiếp trên thiết bị khác."
      : null;

  const syncDisplayState = resolveSyncDisplayState({
    pauseReason: autoSyncState.pauseReason,
    emailUnverified: syncBlockedByEmailVerification,
    accountUnavailable: Boolean(syncAccountUnavailableMessage),
    syncing: autoSyncState.syncing,
    online: autoSyncState.online,
    pendingCount: autoSyncState.pendingCount,
    lastSyncedAt: autoSyncState.lastSyncedAt,
    lastResult: autoSyncState.lastResult,
  });
  const hasLastSyncError = syncDisplayState === "error";

  const SyncIcon =
    syncDisplayState === "local_import_pending" || syncDisplayState === "email_unverified"
      ? ShieldAlert
      : syncDisplayState === "account_unavailable"
        ? User2
        : syncDisplayState === "syncing"
          ? Loader2
          : syncDisplayState === "offline"
            ? WifiOff
            : syncDisplayState === "error"
              ? AlertTriangle
              : syncDisplayState === "pending"
                ? Upload
                : CheckCircle2;

  const syncHeadline =
    syncDisplayState === "local_import_pending"
      ? "Cần đối chiếu dữ liệu nhập"
      : syncDisplayState === "email_unverified"
        ? "Chưa xác thực email"
        : syncDisplayState === "account_unavailable"
          ? "Lưu trên thiết bị này"
          : syncDisplayState === "syncing"
            ? "Đang sao lưu"
            : syncDisplayState === "offline"
              ? "Đang mất kết nối"
              : syncDisplayState === "error"
                ? "Sao lưu gặp lỗi"
                : syncDisplayState === "pending"
                  ? "Đang chờ đồng bộ"
                  : "Đã sao lưu";

  const syncStatusMessage =
    syncDisplayState === "local_import_pending"
      ? "Dữ liệu nhập đang an toàn trên thiết bị nhưng chưa được đối chiếu với tài khoản."
      : syncDisplayState === "email_unverified"
        ? "Dữ liệu vẫn được lưu trên thiết bị này, nhưng chưa thể sao lưu lên tài khoản cho tới khi email được xác thực."
        : syncDisplayState === "account_unavailable"
          ? syncAccountUnavailableMessage
          : syncDisplayState === "offline"
            ? "Bạn đang mất kết nối. Dữ liệu vẫn được lưu trên thiết bị và sẽ gửi lên tài khoản khi có mạng."
            : syncDisplayState === "syncing"
              ? "Đang sao lưu lên tài khoản. Bạn có thể tiếp tục dùng ứng dụng."
              : syncDisplayState === "error"
                ? "Lần đồng bộ gần nhất gặp lỗi. Dữ liệu trên thiết bị vẫn an toàn, bạn có thể thử kiểm tra lại."
                : "Sao lưu sẵn sàng. Dữ liệu lưu trên thiết bị trước, rồi đồng bộ lên tài khoản.";

  return (
    <div className="mx-auto w-full max-w-[1192px] min-w-0 px-5 pb-14 pt-5 lg:px-12 lg:pb-16 lg:pt-8">
      <ScreenGuide {...SCREEN_GUIDES.settings} />
      <div className="flex max-w-[780px] min-w-0 flex-col gap-6 lg:gap-7">
      <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
        Cài đặt
      </h1>

      {/* Conditional recovery / expiry notices */}
      {firstRecoverySnapshot ? (
        <section
          className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-5 sm:flex-row sm:items-center sm:justify-between"
          aria-label="Khôi phục dữ liệu cũ"
        >
          <div className="flex gap-3">
            <RotateCcw className="mt-0.5 size-5 shrink-0 text-app-accent" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-app-ink">Có 1 bản sao dữ liệu cũ chưa được phục hồi</p>
              <p className="mt-0.5 text-[13px] text-app-ink-muted">
                Bấm để khôi phục dữ liệu cũ. Thao tác này sẽ ghi đè dữ liệu hiện tại trên thiết bị này.
              </p>
            </div>
          </div>
          <Button type="button" size="sm" onClick={() => setRecoverySnapshotKey(firstRecoverySnapshot.key)}>
            Khôi phục dữ liệu cũ
          </Button>
        </section>
      ) : null}

      {shouldShowExpiryNotice ? (
        <section
          className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-5 sm:flex-row sm:items-center sm:justify-between"
          aria-label="Trạng thái gói Plus"
        >
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-app-status-warning" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-app-ink">
                {expiryInfo.isExpired ? "Gói Plus đã hết hạn" : `Gói Plus còn ${expiryInfo.daysLeft ?? 0} ngày`}
              </p>
              <p className="mt-0.5 text-[13px] text-app-ink-muted">
                {expiryInfo.isExpired
                  ? "Gia hạn để mở lại quyền Plus trên tài khoản này."
                  : `Chu kỳ hiện tại hết hạn ngày ${formatBillingExpiryDate(expiryInfo.expiresAt)}.`}
              </p>
            </div>
          </div>
          <Button type="button" size="sm" onClick={() => navigate("/billing/plan")}>
            Mở trang gia hạn
          </Button>
        </section>
      ) : null}

      {/* 1. Tài khoản */}
      <section aria-labelledby="settings-account-heading" className="space-y-3">
        <h2 id="settings-account-heading" className="font-serif text-[20px] font-bold text-app-ink">
          Tài khoản
        </h2>
        <div className="space-y-4 rounded-card border border-app-line bg-app-surface p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-accent-soft font-serif text-[18px] font-bold text-app-accent">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Ảnh đại diện" className="h-full w-full object-cover" />
              ) : (
                accountInitial
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-app-ink">{accountLabel}</p>
              <p className="text-[13px] text-app-ink-muted">{planLabel}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="settings-display-name" className="block text-[14px] font-semibold text-app-ink">
                Tên hiển thị
              </label>
              <input
                id="settings-display-name"
                readOnly
                aria-readonly="true"
                value={accountLabel}
                className="min-h-11 w-full rounded-control border border-app-line bg-app-bg-subtle px-3.5 text-[15px] text-app-ink focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="settings-email" className="block text-[14px] font-semibold text-app-ink">
                Email
              </label>
              <input
                id="settings-email"
                type="email"
                readOnly
                aria-readonly="true"
                value={accountEmail}
                className="min-h-11 w-full rounded-control border border-app-line bg-app-bg-subtle px-3.5 text-[15px] text-app-ink focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trải nghiệm */}
      <section aria-labelledby="settings-experience-heading" className="space-y-3">
        <h2 id="settings-experience-heading" className="font-serif text-[20px] font-bold text-app-ink">
          Trải nghiệm
        </h2>
        <div className="divide-y divide-app-line rounded-card border border-app-line bg-app-surface">
          <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-app-ink">Giao diện</p>
              <p className="hidden text-[13px] text-app-ink-muted sm:block">Sáng, tối hoặc theo thiết bị</p>
            </div>
            <fieldset className="flex flex-wrap gap-1.5">
              <legend className="sr-only">Chọn giao diện</legend>
              {themeOptions.map((option) => {
                const selected = theme === option.value;
                return (
                  <label
                    key={option.value}
                    className={cn(
                      "inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-within:ring-2 focus-within:ring-app-accent/40",
                      selected
                        ? "border-app-ink bg-app-ink text-app-surface"
                        : "border-app-line bg-app-surface text-app-ink hover:border-app-accent/40",
                    )}
                  >
                    <input
                      type="radio"
                      name="settings-theme"
                      value={option.value}
                      checked={selected}
                      onChange={() => setTheme(option.value)}
                      className="sr-only"
                    />
                    {option.label}
                  </label>
                );
              })}
            </fieldset>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-app-ink">Nhắc việc trong ứng dụng</p>
              <p className="mt-0.5 text-[13px] text-app-ink-muted">Khi có việc hoặc đánh giá cần quay lại</p>
            </div>
            <Switch
              checked={appPreferences.enableInAppReminders}
              onCheckedChange={handleInAppRemindersChange}
              aria-label="Nhắc việc trong ứng dụng"
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-app-ink">Âm thanh khi xong việc</p>
            </div>
            <Switch
              id="task-complete-sound"
              checked={taskSoundEnabled}
              onCheckedChange={handleTaskSoundEnabledChange}
              aria-label="Âm thanh khi xong việc"
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="shrink-0" aria-hidden="true">
                <MamArtwork width={34} />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-app-ink">Chuyển động của Mầm</p>
                <p className="mt-0.5 text-[13px] text-app-ink-muted">Tắt nếu bạn muốn màn hình yên tĩnh</p>
              </div>
            </div>
            <Switch
              checked={petPreferences.animationEnabled}
              onCheckedChange={handlePetAnimationChange}
              aria-label="Chuyển động của Mầm"
            />
          </div>
        </div>
      </section>

      {/* 3. Dữ liệu */}
      <section
        id="account-sync"
        data-testid="settings-sync-section"
        aria-labelledby="settings-data-heading"
        className="scroll-mt-24 space-y-3"
      >
        <h2 id="settings-data-heading" className="font-serif text-[20px] font-bold text-app-ink">
          Dữ liệu
        </h2>

        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          {/* Backup status row */}
          <div className="space-y-2.5 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <SyncIcon
                  className={cn(
                    "mt-0.5 size-5 shrink-0",
                    autoSyncState.syncing
                      ? "animate-spin text-app-accent"
                      : hasLastSyncError && autoSyncState.online
                        ? "text-app-status-warning"
                        : "text-app-ink-muted",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-[15px] font-semibold text-app-ink">{syncHeadline}</p>
                  <p
                    data-testid={
                      autoSyncState.pauseReason === "local_import_pending" ? undefined : "settings-sync-status-copy"
                    }
                    className="text-[13px] leading-relaxed text-app-ink-muted"
                  >
                    {syncStatusMessage}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-app-ink-muted">
                    <span data-testid="settings-sync-last-synced">{formatSyncTime(autoSyncState.lastSyncedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span data-testid="settings-sync-pending-count">
                      {autoSyncState.pendingCount > 0
                        ? `${autoSyncState.pendingCount} thay đổi chờ đồng bộ`
                        : "Không có thay đổi chờ đồng bộ"}
                    </span>
                  </div>
                </div>
              </div>

              {isConfigured && user ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRetrySync}
                  disabled={autoSyncState.syncing || autoSyncState.pauseReason === "local_import_pending"}
                  className="shrink-0 text-[13px] text-app-accent hover:bg-app-accent-soft"
                >
                  <RefreshCw className={cn("mr-1.5 size-3.5", autoSyncState.syncing && "animate-spin")} aria-hidden="true" />
                  Kiểm tra sao lưu
                </Button>
              ) : null}
            </div>

            {syncBlockedByEmailVerification ? (
              <div
                data-testid="settings-sync-email-unverified"
                className="rounded-control border border-app-status-warning/30 bg-app-status-warning/10 px-3.5 py-2.5 text-[13px] text-app-ink"
              >
                <p className="font-semibold">Email chưa xác thực, đồng bộ tài khoản đang tạm dừng</p>
                <p className="mt-0.5 text-app-ink-muted">{lastOutboxSyncSnapshot.message}</p>
              </div>
            ) : null}

            {autoSyncState.lastResult?.message ? (
              <div
                data-testid="settings-sync-last-result"
                className="rounded-control border border-app-line bg-app-bg-subtle px-3.5 py-2.5 text-[13px] text-app-ink-soft"
              >
                <p className="font-semibold text-app-ink">Kết quả gần nhất</p>
                <p className="mt-0.5">{autoSyncState.lastResult.message}</p>
              </div>
            ) : null}
          </div>

          {/* Local export row */}
          <button
            type="button"
            onClick={handleExport}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <Download className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-app-ink">Tải dữ liệu của bạn</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
          </button>

          {/* Cloud account export row (when signed in) */}
          {isConfigured && user ? (
            <button
              type="button"
              data-testid="settings-account-export"
              disabled={isExportingAccount}
              onClick={() => void handleAccountExport()}
              className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
            >
              <span className="flex min-w-0 items-center gap-3.5">
                {isExportingAccount ? (
                  <Loader2 className="size-5 shrink-0 animate-spin text-app-accent" aria-hidden="true" />
                ) : (
                  <CloudDownload className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
                )}
                <span className="text-[15px] font-semibold text-app-ink">Xuất dữ liệu tài khoản</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
            </button>
          ) : null}

          {/* Local import row */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
            <span className="flex min-w-0 items-center gap-3.5">
              <Upload className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-app-ink">Khôi phục từ tệp sao lưu</span>
                <span className="block text-[12px] text-app-ink-muted">Chọn tệp JSON đã tải về trước đó</span>
              </span>
            </span>
            <LocalDataImportManager
              currentData={userData}
              ownerUid={user?.uid ?? null}
              demoMode={isDemoMode()}
              online={autoSyncState.online}
              onDataChanged={reloadUserData}
              triggerSyncNow={autoSyncState.triggerSyncNow}
            />
          </div>

          {/* 12-week settings link */}
          <button
            type="button"
            onClick={() => navigate("/12-week-system?tab=settings")}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <CalendarDays className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-app-ink">Cài đặt chu kỳ 12 tuần</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
          </button>

          {/* Clear Owl memory row */}
          <button
            type="button"
            aria-label="Xóa bộ nhớ Trợ lý"
            onClick={() => setIsClearAssistantMemoryDialogOpen(true)}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="shrink-0" aria-hidden="true">
                <OwlBadge size={28} />
              </span>
              <span className="text-[15px] font-semibold text-app-ink">Xóa những gì Cú ghi nhớ về bạn</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 4. Khác */}
      <section aria-labelledby="settings-other-heading" className="space-y-3">
        <h2 id="settings-other-heading" className="font-serif text-[20px] font-bold text-app-ink">
          Khác
        </h2>
        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          <button
            type="button"
            onClick={() => navigate("/billing/plan")}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <CreditCard className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-app-ink">Gói và thanh toán</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/help")}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <CircleHelp className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-app-ink">Trợ giúp</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
          </button>

          {isConfigured && user ? (
            <button
              type="button"
              onClick={() => setIsLogoutDialogOpen(true)}
              className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
            >
              <span className="flex min-w-0 items-center gap-3.5">
                <LogOut className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
                <span className="text-[15px] font-semibold text-app-ink">Đăng xuất</span>
              </span>
            </button>
          ) : null}
        </div>
      </section>

      {/* 5. Xóa */}
      <section aria-labelledby="settings-delete-heading" className="space-y-3">
        <div>
          <h2 id="settings-delete-heading" className="font-serif text-[20px] font-bold text-app-ink">
            Xóa
          </h2>
          <p className="mt-0.5 text-[14px] text-app-ink-muted">Nên tải dữ liệu về trước.</p>
        </div>

        <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
          <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-app-ink">Xóa dữ liệu trên thiết bị này</p>
              <p className="mt-0.5 text-[13px] text-app-ink-muted">Bản sao trên tài khoản vẫn còn</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Xóa tất cả dữ liệu"
              className="min-h-10 shrink-0 self-start border-app-status-error/45 bg-app-surface text-app-status-error hover:bg-app-status-error/10 hover:text-app-status-error sm:self-center"
              onClick={() => setIsClearDataDialogOpen(true)}
            >
              Xóa dữ liệu
            </Button>
          </div>

          {isConfigured && user ? (
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-app-ink">Xóa tài khoản</p>
                <p className="mt-0.5 text-[13px] text-app-ink-muted">Không thể khôi phục</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="settings-delete-account-open"
                className="min-h-10 shrink-0 self-start border-app-status-error/45 bg-app-surface text-app-status-error hover:bg-app-status-error/10 hover:text-app-status-error sm:self-center"
                onClick={() => setIsDeleteAccountDialogOpen(true)}
              >
                Xóa tài khoản
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Subtle legal & version links */}
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-[13px] text-app-ink-muted">
        <Link to="/privacy" className="hover:text-app-accent hover:underline">
          Bảo mật
        </Link>
        <Link to="/terms" className="hover:text-app-accent hover:underline">
          Điều khoản
        </Link>
        <Link to="/billing/faq" className="hover:text-app-accent hover:underline">
          Hỏi đáp thanh toán
        </Link>
        <span className="ml-auto text-[12px]">Dear Our Future</span>
      </footer>

      {/* Confirmation Dialogs */}
      <AlertDialog open={Boolean(recoverySnapshotKey)} onOpenChange={(open) => !open && setRecoverySnapshotKey(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Khôi phục dữ liệu cũ?</AlertDialogTitle>
            <AlertDialogDescription>
              Dữ liệu hiện tại trên thiết bị này sẽ được thay bằng bản sao dữ liệu cũ. Hãy tải bản sao lưu thiết bị
              trước nếu bạn muốn giữ cả hai phiên bản.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Quay lại</AlertDialogCancel>
            <AlertDialogAction onClick={handleRestoreMigrationBackup}>Khôi phục dữ liệu cũ</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isClearAssistantMemoryDialogOpen} onOpenChange={setIsClearAssistantMemoryDialogOpen}>
        <AlertDialogContent data-testid="settings-clear-assistant-memory-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa bộ nhớ Trợ lý AI?</AlertDialogTitle>
            <AlertDialogDescription>
              Hành động này xóa các ghi nhớ cá nhân mà Trợ lý AI đã lưu về bạn trên thiết bị hoặc tài khoản hiện tại.
              Các mục tiêu, kế hoạch và dữ liệu chính của bạn sẽ được giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Quay lại</AlertDialogCancel>
            <AlertDialogAction
              data-testid="settings-clear-assistant-memory-confirm"
              onClick={handleClearAssistantMemory}
              className="bg-app-status-warning text-white hover:bg-app-status-warning/90 dark:text-[var(--app-ink-on-accent)]"
            >
              Xóa bộ nhớ Trợ lý
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isLogoutDialogOpen} onOpenChange={(open) => !isLoggingOut && setIsLogoutDialogOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Đăng xuất khỏi tài khoản?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có thể đăng nhập lại bất cứ lúc nào để tiếp tục đồng bộ tiến độ trên tài khoản của mình.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoggingOut}>Quay lại</AlertDialogCancel>
            <AlertDialogAction
              disabled={isLoggingOut}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmLogout();
              }}
            >
              {isLoggingOut ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" /> : null}
              Đăng xuất
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isDeleteAccountDialogOpen} onOpenChange={handleDeleteAccountDialogChange}>
        <AlertDialogContent data-testid="settings-delete-account-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteAccountConfirmStep === "review" ? "Xóa tài khoản và dữ liệu?" : "Xác nhận xóa tài khoản lần cuối"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteAccountConfirmStep === "review"
                ? "Hành động này xóa dữ liệu tài khoản trên hệ thống, dữ liệu trên thiết bị này, mục tiêu, kế hoạch, thanh toán liên quan và không thể hoàn tác từ trong ứng dụng."
                : "Sau bước này, tài khoản sẽ bị xóa hoặc vô hiệu hóa theo khả năng của hệ thống. Bạn sẽ được đăng xuất và ứng dụng quay về trạng thái mới."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteAccountConfirmStep === "review" ? (
            <div className="flex flex-wrap items-center gap-2 rounded-control bg-app-accent-soft px-4 py-3 text-[14px] text-app-ink">
              <Download className="size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <span>Nên tải một bản về trước.</span>
              <button
                type="button"
                onClick={handleExport}
                className="font-semibold text-app-accent underline-offset-4 hover:underline"
              >
                Tải dữ liệu
              </button>
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel ref={deleteAccountCancelRef} disabled={isDeletingAccount}>
              Quay lại
            </AlertDialogCancel>
            {deleteAccountConfirmStep === "review" ? (
              <AlertDialogAction
                disabled={isDeletingAccount}
                data-testid="settings-delete-account-continue"
                onClick={(event) => {
                  event.preventDefault();
                  setDeleteAccountConfirmStep("final");
                  requestAnimationFrame(() => deleteAccountCancelRef.current?.focus());
                }}
                className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              >
                Tôi hiểu, tiếp tục
              </AlertDialogAction>
            ) : (
              <AlertDialogAction
                disabled={isDeletingAccount}
                data-testid="settings-delete-account-confirm"
                onClick={(event) => {
                  event.preventDefault();
                  void handleDeleteAccount();
                }}
                className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              >
                {isDeletingAccount ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Xóa tài khoản
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isClearDataDialogOpen} onOpenChange={handleClearDataDialogChange}>
        <AlertDialogContent data-testid="settings-clear-data-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {clearDataConfirmStep === "review" ? "Xóa dữ liệu trên thiết bị này?" : "Xác nhận lần cuối"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {clearDataConfirmStep === "review"
                ? "Hành động này xóa dữ liệu trên thiết bị này: mục tiêu, kế hoạch, nhật ký, vision board và các bản nháp. Dữ liệu sẽ mất và không khôi phục được."
                : "Sau bước này, dữ liệu trên thiết bị này sẽ bị xóa và ứng dụng quay về trạng thái mới. Hành động này không thể hoàn tác từ trong ứng dụng."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {clearDataConfirmStep === "review" ? (
            <div className="flex flex-wrap items-center gap-2 rounded-control bg-app-accent-soft px-4 py-3 text-[14px] text-app-ink">
              <Download className="size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <span>Nên tải một bản về trước.</span>
              <button
                type="button"
                onClick={handleExport}
                className="font-semibold text-app-accent underline-offset-4 hover:underline"
              >
                Tải dữ liệu
              </button>
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel ref={clearDataCancelRef}>Giữ lại</AlertDialogCancel>
            {clearDataConfirmStep === "review" ? (
              <AlertDialogAction
                onClick={(event) => {
                  event.preventDefault();
                  setClearDataConfirmStep("final");
                  requestAnimationFrame(() => clearDataCancelRef.current?.focus());
                }}
                className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              >
                Tôi hiểu, tiếp tục
              </AlertDialogAction>
            ) : (
              <AlertDialogAction
                onClick={handleClearAllData}
                className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              >
                Xóa tất cả dữ liệu
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </div>
  );
}
