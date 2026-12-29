import { type RefObject, useCallback, useState } from "react";
import type { NavigateFunction } from "react-router";
import { toast } from "sonner";
import { isDemoMode } from "@/app/utils/app-mode";
import { downloadDataExport } from "@/app/utils/local-data-backup";
import {
  getBrowserNotificationStatus,
  requestBrowserNotificationPermission,
  sendTestBrowserNotification,
} from "@/app/utils/production";
import {
  type AppPreferences,
  archiveOutboxItem,
  clearLocalDeviceSignals,
  deleteAllUserData,
  formatDateInputValue,
  getUserData,
  type InAppReminder,
  resetTwelveWeekGoalCycle,
  restoreArchivedOutbox,
  restoreOutboxItem,
  type SyncOutboxItem,
  trackAppEvent,
  updateAppPreferences,
} from "@/app/utils/storage";
import { regenerateUpcomingTaskInstances } from "@/app/utils/storage-twelve-week";
import type { Goal, TimeBlock, TwelveWeekSystem } from "@/app/utils/storage-types";
import { getCurrentWeekStartDate } from "@/app/utils/twelve-week-system-ui";
import { validateTimeBlocks } from "@/features/plan12week/logic/timeBlocks";
import { enqueueLeadMetricUpsertedMutations } from "@/features/plan12week/persistence/leadMetricMutation";
import { enqueuePlanSnapshotUpdatedMutation } from "@/features/plan12week/persistence/planSnapshotMutation";
import { deleteAccount, deleteCloudWorkspace, exportCloudWorkspace } from "@/services/syncService";

interface UseTwelveWeekSettingsActionsOptions {
  activeGoal: Goal | null;
  system: TwelveWeekSystem | null;
  activeGoalIdRef: RefObject<string | null>;
  commitSystemUpdate: (nextSystem: TwelveWeekSystem) => TwelveWeekSystem;
  refreshSnapshotMeta: () => void;
  loadGoalData: (preferredGoalId?: string) => void;
  handleTabChange: (value: string) => void;
  setActiveTab: (value: string) => void;
  setBrowserNotificationStatus: (value: ReturnType<typeof getBrowserNotificationStatus>) => void;
  setIsClearLocalDialogOpen: (open: boolean) => void;
  setIsResetDialogOpen: (open: boolean) => void;
  setIsDeleteDataDialogOpen: (open: boolean) => void;
  setIsDeletingData: (loading: boolean) => void;
  isSignedIn: boolean;
  logout?: () => Promise<void>;
  navigate: NavigateFunction;
}

export function useTwelveWeekSettingsActions({
  activeGoal,
  system,
  activeGoalIdRef,
  commitSystemUpdate,
  refreshSnapshotMeta,
  loadGoalData,
  handleTabChange,
  setActiveTab,
  setBrowserNotificationStatus,
  setIsClearLocalDialogOpen,
  setIsResetDialogOpen,
  setIsDeleteDataDialogOpen,
  setIsDeletingData,
  isSignedIn,
  logout,
  navigate,
}: UseTwelveWeekSettingsActionsOptions) {
  const commitPlanSnapshotUpdate = useCallback(
    (nextSystem: TwelveWeekSystem) => {
      const savedSystem = commitSystemUpdate(nextSystem);
      if (activeGoal) enqueuePlanSnapshotUpdatedMutation(activeGoal.id, savedSystem, "manual_update");
      return savedSystem;
    },
    [activeGoal, commitSystemUpdate],
  );

  const handleReviewDayChange = useCallback(
    (value: string) => {
      if (!system) return;
      commitPlanSnapshotUpdate(
        regenerateUpcomingTaskInstances({
          ...system,
          reviewDay: value,
        }),
      );
      toast.success("Ngày đánh giá tuần đã được cập nhật.");
    },
    [system, commitPlanSnapshotUpdate],
  );

  const handleReminderTimeChange = useCallback(
    (value: string) => {
      if (!system) return;
      if (!/^\d{2}:\d{2}$/.test(value)) return;
      commitSystemUpdate({
        ...system,
        dailyReminderTime: value,
      });
      updateAppPreferences({ preferredReminderHour: Number.parseInt(value.split(":")[0] ?? "19", 10) || 19 });
      refreshSnapshotMeta();
    },
    [system, commitSystemUpdate, refreshSnapshotMeta],
  );

  const handleLoadPreferenceChange = useCallback(
    (value: string) => {
      if (!system) return;
      commitPlanSnapshotUpdate({
        ...system,
        tacticLoadPreference: value as typeof system.tacticLoadPreference,
      });
    },
    [system, commitPlanSnapshotUpdate],
  );

  const handleStatusChange = useCallback(
    (value: string) => {
      if (!system) return;
      commitPlanSnapshotUpdate({
        ...system,
        status: value as typeof system.status,
      });
    },
    [system, commitPlanSnapshotUpdate],
  );

  const handleTacticPriorityChange = useCallback(
    (tacticId: string | undefined, value: string) => {
      if (!activeGoal || !system || !tacticId) return;

      const savedSystem = commitPlanSnapshotUpdate({
        ...system,
        leadIndicators: system.leadIndicators.map((indicator, index) => {
          const indicatorId = indicator.id ?? `tactic_${index}`;
          return indicatorId === tacticId
            ? { ...indicator, priority: Number.parseInt(value, 10) || index + 1 }
            : indicator;
        }),
      });
      enqueueLeadMetricUpsertedMutations(activeGoal.id, savedSystem, "manual_update", { indicatorIds: [tacticId] });
      trackAppEvent("12_week_tactic_updated", activeGoal.id, { tacticId, field: "priority", value });
    },
    [activeGoal, system, commitPlanSnapshotUpdate],
  );

  const handleTacticTypeChange = useCallback(
    (tacticId: string | undefined, value: string) => {
      if (!activeGoal || !system || !tacticId) return;

      const savedSystem = commitPlanSnapshotUpdate({
        ...system,
        leadIndicators: system.leadIndicators.map((indicator, index) => {
          const indicatorId = indicator.id ?? `tactic_${index}`;
          return indicatorId === tacticId
            ? { ...indicator, type: value === "optional" ? "optional" : "core" }
            : indicator;
        }),
      });
      enqueueLeadMetricUpsertedMutations(activeGoal.id, savedSystem, "manual_update", { indicatorIds: [tacticId] });
      trackAppEvent("12_week_tactic_updated", activeGoal.id, { tacticId, field: "type", value });
    },
    [activeGoal, system, commitPlanSnapshotUpdate],
  );

  const handleTimeBlocksChange = useCallback(
    (blocks: TimeBlock[]) => {
      if (!system) return;

      const validation = validateTimeBlocks(blocks);
      if (!validation.isValid) {
        toast.error(validation.errors[0] ?? "Lịch tuần tham chiếu chưa hợp lệ.");
        return;
      }

      commitPlanSnapshotUpdate({
        ...system,
        weeklyTimeBlocks: blocks,
      });
      toast.success("Lịch tuần tham chiếu đã được lưu.");
    },
    [system, commitPlanSnapshotUpdate],
  );

  const handlePreferenceToggle = useCallback(
    <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => {
      updateAppPreferences({ [key]: value } as Pick<AppPreferences, K>);
      refreshSnapshotMeta();
    },
    [refreshSnapshotMeta],
  );

  const handleArchivePendingOutbox = useCallback(() => {
    const data = getUserData();
    data.syncOutbox
      .filter((item) => item.status === "pending")
      .forEach((item) => {
        archiveOutboxItem(item.id);
      });
    refreshSnapshotMeta();
  }, [refreshSnapshotMeta]);

  const handleOutboxItemToggle = useCallback(
    (item: SyncOutboxItem) => {
      if (item.status === "pending") {
        archiveOutboxItem(item.id);
        toast.success("Mục đang chờ đồng bộ đã được lưu lại.");
      } else {
        restoreOutboxItem(item.id);
        toast.success("Mục đã được đưa lại vào việc đang chờ đồng bộ.");
      }
      refreshSnapshotMeta();
    },
    [refreshSnapshotMeta],
  );

  const handleRestoreArchivedOutbox = useCallback(() => {
    restoreArchivedOutbox();
    toast.success("Các thay đổi chưa gửi đã được đưa lại vào việc đang chờ đồng bộ.");
    refreshSnapshotMeta();
  }, [refreshSnapshotMeta]);

  const handleOpenReminder = useCallback(
    (reminder: InAppReminder) => {
      if (!activeGoal) return;
      if (reminder.goalId && reminder.goalId !== activeGoal.id) {
        loadGoalData(reminder.goalId);
      }
      handleTabChange(reminder.kind === "review" ? "week" : "today");
    },
    [activeGoal, loadGoalData, handleTabChange],
  );

  const handleExportLocalData = useCallback(() => {
    downloadDataExport(getUserData(), activeGoal?.id ?? null);
    toast.success("Đã tải bản xuất dữ liệu.");
  }, [activeGoal?.id]);

  const handleExportCloudWorkspace = async () => {
    if (isDemoMode()) {
      toast.info(
        "Chế độ chỉ lưu trên thiết bị chưa bật xuất dữ liệu tài khoản. Hãy dùng bản xuất dữ liệu trên thiết bị.",
      );
      return;
    }
    try {
      const data = await exportCloudWorkspace();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `vision-board-account-${formatDateInputValue(new Date())}.json`;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      trackAppEvent("cloud_workspace_exported", activeGoal?.id ?? "", { counts: JSON.stringify(data.counts) });
      toast.success("Đã tải bản sao dữ liệu tài khoản.");
    } catch (_error) {
      toast.error("Không thể xuất dữ liệu tài khoản. Kiểm tra kết nối và thử lại.");
    }
  };

  const [isDeleteCloudDialogOpen, setIsDeleteCloudDialogOpen] = useState(false);

  const handleDeleteCloudWorkspace = useCallback(() => {
    if (isDemoMode()) {
      toast.info("Chế độ chỉ lưu trên thiết bị chưa bật xóa dữ liệu tài khoản.");
      return;
    }
    setIsDeleteCloudDialogOpen(true);
  }, []);

  const handleConfirmDeleteCloudWorkspace = useCallback(async () => {
    setIsDeleteCloudDialogOpen(false);
    try {
      const result = await deleteCloudWorkspace();
      trackAppEvent("cloud_workspace_deleted", activeGoal?.id ?? "", {
        policy: result.policy,
        counts: JSON.stringify(result.counts),
      });
      toast.success("Đã xóa dữ liệu 12 tuần đã sao lưu.", {
        description: "Dữ liệu trên thiết bị, quyền Plus và tài khoản không bị ảnh hưởng.",
      });
    } catch (_error) {
      toast.error("Không thể xóa dữ liệu đã đồng bộ. Kiểm tra kết nối và thử lại.");
    }
  }, [activeGoal?.id]);

  const handleClearLocalSignals = useCallback(() => {
    clearLocalDeviceSignals();
    setIsClearLocalDialogOpen(false);
    toast.success("Đã xóa nhật ký, việc đang chờ đồng bộ và trạng thái nhắc việc trên thiết bị này.");
    refreshSnapshotMeta();
  }, [setIsClearLocalDialogOpen, refreshSnapshotMeta]);

  const handleDeleteAllData = useCallback(async () => {
    const shouldDeleteRemoteAccount = !isDemoMode() && isSignedIn;
    setIsDeletingData(true);

    try {
      const accountDeleteResult = shouldDeleteRemoteAccount ? await deleteAccount() : null;
      if (logout) {
        try {
          await logout();
        } catch (logoutError) {
          console.error("Lỗi khi đăng xuất trong settings actions:", logoutError);
        }
      }
      deleteAllUserData();
      setIsDeleteDataDialogOpen(false);

      if (accountDeleteResult && !accountDeleteResult.firebaseAccountDeleted) {
        toast.warning("Dữ liệu đã được xóa, nhưng tài khoản cần được kiểm tra lại.");
      } else {
        toast.success(
          shouldDeleteRemoteAccount ? "Đã xóa tài khoản và dữ liệu." : "Đã xóa toàn bộ dữ liệu trên thiết bị.",
        );
      }

      navigate("/");
    } catch (_error) {
      toast.error("Không thể xóa dữ liệu lúc này. Hãy kiểm tra kết nối và thử lại.");
    } finally {
      setIsDeletingData(false);
    }
  }, [isSignedIn, logout, navigate, setIsDeleteDataDialogOpen, setIsDeletingData]);

  const handleOpenDeleteDataDialog = useCallback(() => {
    setIsDeleteDataDialogOpen(true);
  }, [setIsDeleteDataDialogOpen]);

  const handleBrowserNotificationToggle = useCallback(
    async (value: boolean) => {
      if (!activeGoal) return;
      const actionGoalId = activeGoal.id;
      updateAppPreferences({ enableBrowserNotifications: value });

      if (value) {
        const permission = await requestBrowserNotificationPermission();
        setBrowserNotificationStatus(permission);

        if (permission === "granted") {
          sendTestBrowserNotification();
          toast.success("Thông báo trên thiết bị đã được bật.");
        } else if (permission === "denied") {
          toast.error("Thiết bị đang chặn thông báo.");
        } else if (permission === "unsupported") {
          toast.info("Thiết bị hiện tại không hỗ trợ thông báo.");
        }
      } else {
        toast.success("Đã tắt thông báo trên thiết bị.");
        setBrowserNotificationStatus(getBrowserNotificationStatus());
      }

      if (activeGoalIdRef.current === actionGoalId) {
        refreshSnapshotMeta();
      }
    },
    [activeGoal, activeGoalIdRef, setBrowserNotificationStatus, refreshSnapshotMeta],
  );

  const handleResetCycle = useCallback(() => {
    if (!activeGoal || !system) return;
    const resetFrom = getCurrentWeekStartDate(system.weekStartsOn ?? "Monday");
    const didReset = resetTwelveWeekGoalCycle(activeGoal.id, resetFrom);

    if (!didReset) {
      toast.error("Không thể reset chu kỳ lúc này.");
      return;
    }

    trackAppEvent("12_week_cycle_reset", activeGoal.id, {
      resetFrom: formatDateInputValue(resetFrom),
      totalWeeks: String(system.totalWeeks),
    });
    setIsResetDialogOpen(false);
    const resetSystem = getUserData().goals.find((goal) => goal.id === activeGoal.id)?.twelveWeekSystem;
    if (resetSystem) enqueuePlanSnapshotUpdatedMutation(activeGoal.id, resetSystem, "reset");
    setActiveTab("today");
    toast.success("Chu kỳ đã được reset từ tuần này.", {
      description: "Việc, check-in và đánh giá tuần của chu kỳ hiện tại đã được làm mới để bạn bắt đầu lại gọn hơn.",
    });
    loadGoalData(activeGoal.id);
  }, [activeGoal, system, setIsResetDialogOpen, setActiveTab, loadGoalData]);

  return {
    handleReviewDayChange,
    handleReminderTimeChange,
    handleLoadPreferenceChange,
    handleStatusChange,
    handleTacticPriorityChange,
    handleTacticTypeChange,
    handleTimeBlocksChange,
    handlePreferenceToggle,
    handleArchivePendingOutbox,
    handleOutboxItemToggle,
    handleRestoreArchivedOutbox,
    handleOpenReminder,
    handleExportLocalData,
    handleExportCloudWorkspace,
    handleDeleteCloudWorkspace,
    handleConfirmDeleteCloudWorkspace,
    isDeleteCloudDialogOpen,
    setIsDeleteCloudDialogOpen,
    handleClearLocalSignals,
    handleDeleteAllData,
    handleOpenDeleteDataDialog,
    handleBrowserNotificationToggle,
    handleResetCycle,
  };
}
