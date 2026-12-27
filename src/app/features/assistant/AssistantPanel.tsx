import {
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type ChangeEvent,
  type MouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { isRealMode, shouldShowAssistantDebugUi } from "@/app/utils/app-mode";
import { useOptionalAutoCloudSyncContext } from "@/features/plan12week/hooks/AutoCloudSyncProvider";
import { useAuthContext } from "@/lib/auth/AuthContext";
import { OwlBadge } from "../../components/shared/MascotArtwork";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { AssistantActionCard, renderActionPreview } from "./AssistantActionCard";
import { AssistantMessageContent } from "./AssistantMessageContent";
import { AssistantObservabilityPanel } from "./AssistantObservabilityPanel";
import { executeAction } from "./executeAction";
import type { AssistantAction } from "./parseActions";
import { filterCommands, getHelpMessage, type SlashCommand } from "./slashCommands";
import type { FeedbackReason } from "./types";
import { useAssistant } from "./useAssistant";
import { useSpeechToText } from "./useSpeechToText";

interface AssistantPanelProps {
  open: boolean;
  onClose: () => void;
  route?: string;
}

const FEEDBACK_REASON_VALUES: FeedbackReason[] = [
  "wrong_action",
  "wrong_context",
  "too_long",
  "too_generic",
  "unsafe",
  "other",
];

function normalizeFeedbackReason(value: string): FeedbackReason {
  return FEEDBACK_REASON_VALUES.includes(value as FeedbackReason) ? (value as FeedbackReason) : "other";
}

function getWorkflowTypeLabel(type: string): string {
  switch (type) {
    case "create_goal_workflow":
      return "Tạo mục tiêu";
    case "create_task_workflow":
      return "Thêm việc";
    case "create_12_week_plan_workflow":
      return "Kế hoạch 12 tuần";
    case "weekly_review_workflow":
      return "Đánh giá tuần";
    case "reflection_workflow":
      return "Nhật ký";
    default:
      return "Chuỗi hành động";
  }
}

export function AssistantPanel({ open, onClose, route }: AssistantPanelProps) {
  const { user } = useAuthContext();
  const userId = user?.uid ?? null;
  const [showDebugPanel, setShowDebugPanel] = useState(false);

  const {
    messages,
    setMessages,
    isTyping,
    send,
    suggestions,
    error,
    retry,
    stopGeneration,
    clearHistory,
    submitFeedback,
    messageFeedback,
    pendingWorkflow,
  } = useAssistant({ route });
  const [inputText, setInputText] = useState("");
  const [activeFeedbackMessageId, setActiveFeedbackMessageId] = useState<string | null>(null);
  const [feedbackReason, setFeedbackReason] = useState<FeedbackReason>("other");
  const [feedbackCorrection, setFeedbackCorrection] = useState("");

  const handleSpeechFinalResult = useCallback((text: string) => {
    setInputText((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${text}` : text;
    });
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 84)}px`;
      }
    }, 50);
  }, []);

  const {
    isSupported: isSpeechSupported,
    isListening: isSpeechListening,
    interimTranscript,
    error: speechError,
    startListening: startSpeechListening,
    stopListening: stopSpeechListening,
  } = useSpeechToText({
    onFinalResult: handleSpeechFinalResult,
  });

  const [isClearHistoryOpen, setIsClearHistoryOpen] = useState(false);
  const [selectedCommandIndex, setSelectedCommandIndex] = useState(0);
  const [actionStatus, setActionStatus] = useState<
    Record<
      string,
      {
        status: "pending" | "executing" | "done" | "error" | "rejected";
        errorMessage?: string;
        verified?: boolean;
        alreadyDone?: boolean;
      }
    >
  >({});
  const syncState = useOptionalAutoCloudSyncContext();
  const realMode = isRealMode();
  const showAssistantDebugUi = shouldShowAssistantDebugUi();

  const [showSyncSuccess, setShowSyncSuccess] = useState(false);
  const prevSyncingRef = useRef(false);
  const prevPendingCountRef = useRef(0);

  useEffect(() => {
    if (!syncState) return;
    const wasSyncing = prevSyncingRef.current;
    const wasPending = prevPendingCountRef.current > 0;

    if ((wasSyncing || wasPending) && !syncState.syncing && syncState.pendingCount === 0 && syncState.online) {
      setShowSyncSuccess(true);
      const timer = setTimeout(() => {
        setShowSyncSuccess(false);
      }, 3000);
      return () => clearTimeout(timer);
    }

    prevSyncingRef.current = syncState.syncing;
    prevPendingCountRef.current = syncState.pendingCount;
  }, [syncState?.syncing, syncState?.pendingCount, syncState?.online, syncState]);

  const renderSyncStatus = () => {
    if (!syncState || !realMode) return null;

    if (!syncState.online) {
      return (
        <div className="flex items-center gap-1.5 border-t border-app-line bg-app-status-warning/12 px-5 py-1.5 text-xs text-app-ink">
          <WifiOff size={12} className="shrink-0 text-app-status-warning" aria-hidden="true" />
          <span>Đang ngoại tuyến. Dữ liệu đã lưu trên thiết bị này.</span>
        </div>
      );
    }

    if (syncState.syncing) {
      return (
        <div className="flex items-center gap-1.5 border-t border-app-line bg-app-bg-subtle px-5 py-1.5 text-xs text-app-ink-muted">
          <Loader2 size={12} className="shrink-0 animate-spin text-app-accent" aria-hidden="true" />
          <span>Dữ liệu đã lưu trên thiết bị. Đang sao lưu lên tài khoản...</span>
        </div>
      );
    }

    if (showSyncSuccess) {
      return (
        <div className="flex items-center gap-1.5 border-t border-app-line bg-app-accent-soft px-5 py-1.5 text-xs text-app-accent">
          <CheckCircle2 size={12} className="shrink-0" aria-hidden="true" />
          <span>Đã sao lưu lên tài khoản.</span>
        </div>
      );
    }

    return null;
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const trimmedInput = inputText.trim();
  const filteredCommands = filterCommands(trimmedInput);
  const isShowingCommands = trimmedInput.startsWith("/") && filteredCommands.length > 0;

  const handleExecuteAction = useCallback(
    async (action: AssistantAction) => {
      setActionStatus((prev) => ({ ...prev, [action.id]: { status: "executing" } }));
      try {
        const result = await executeAction(action, userId);
        if (result.success) {
          setActionStatus((prev) => ({
            ...prev,
            [action.id]: {
              status: "done",
              verified: result.verified,
              alreadyDone: result.alreadyDone,
            },
          }));
        } else {
          setActionStatus((prev) => ({ ...prev, [action.id]: { status: "error", errorMessage: result.message } }));
        }
      } catch (execError) {
        const errorMessage = execError instanceof Error ? execError.message : "Đã có lỗi xảy ra";
        setActionStatus((prev) => ({ ...prev, [action.id]: { status: "error", errorMessage } }));
      }
    },
    [userId],
  );

  const handleRejectAction = useCallback((action: AssistantAction) => {
    setActionStatus((prev) => ({ ...prev, [action.id]: { status: "rejected" } }));
  }, []);

  const handleExecuteAllActions = useCallback(
    async (actionsToRun: AssistantAction[]) => {
      for (const action of actionsToRun) {
        let shouldSkip = false;
        setActionStatus((prev) => {
          const status = prev[action.id]?.status;
          if (status === "done" || status === "rejected") {
            shouldSkip = true;
          }
          return prev;
        });

        if (shouldSkip) continue;

        setActionStatus((prev) => ({ ...prev, [action.id]: { status: "executing" } }));
        try {
          const result = await executeAction(action, userId);
          if (result.success) {
            setActionStatus((prev) => ({
              ...prev,
              [action.id]: {
                status: "done",
                verified: result.verified,
                alreadyDone: result.alreadyDone,
              },
            }));
          } else {
            setActionStatus((prev) => ({ ...prev, [action.id]: { status: "error", errorMessage: result.message } }));
            break;
          }
        } catch (execError) {
          const errorMessage = execError instanceof Error ? execError.message : "Đã có lỗi xảy ra";
          setActionStatus((prev) => ({ ...prev, [action.id]: { status: "error", errorMessage } }));
          break;
        }
      }
    },
    [userId],
  );

  const resizeTextarea = useCallback(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 84)}px`;
  }, []);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  });

  useEffect(() => {
    if (!open || !textareaRef.current) return;
    textareaRef.current.focus();
    resizeTextarea();
  }, [open, resizeTextarea]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handleSubmit = useCallback(() => {
    const trimmed = inputText.trim();
    if (!trimmed || isTyping) return;
    void send(trimmed);
    setInputText("");
    window.requestAnimationFrame(resizeTextarea);
  }, [inputText, isTyping, resizeTextarea, send]);

  const handleSelectCommand = useCallback(
    (cmd: SlashCommand) => {
      if (cmd.action === "clear") {
        clearHistory();
        setInputText("");
        textareaRef.current?.focus();
      } else if (cmd.action === "help") {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: getHelpMessage(),
            createdAt: Date.now(),
            status: "complete",
          },
        ]);
        setInputText("");
        textareaRef.current?.focus();
      } else if (cmd.action === "audit") {
        let content = "**Nhật ký hành động:**\n\n";
        try {
          const raw = localStorage.getItem("assistant.action_audit_log");
          const logs = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(logs) || logs.length === 0) {
            content += "*Chưa có hành động nào được thực hiện.*";
          } else {
            const recentLogs = logs.slice(0, 10);
            content += recentLogs
              .map((log: { success: boolean; timestamp: string; label: string; type: string; message: string }) => {
                const icon = log.success ? "✅" : "❌";
                const time = new Date(log.timestamp).toLocaleTimeString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                });
                return `${icon} **[${time}]** ${log.label || log.type} - *${log.message}*`;
              })
              .join("\n");
          }
        } catch {
          content += "*Lỗi khi đọc nhật ký hành động.*";
        }

        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content,
            createdAt: Date.now(),
            status: "complete",
          },
        ]);
        setInputText("");
        textareaRef.current?.focus();
      } else if (cmd.promptText) {
        const prompt = cmd.promptText;
        setInputText(prompt);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(prompt.length, prompt.length);
          }
        }, 0);
      }
    },
    [clearHistory, setMessages],
  );

  const handleKeyDownWithCommands = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (isShowingCommands) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setSelectedCommandIndex((prev) => (prev + 1) % filteredCommands.length);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          setSelectedCommandIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
        } else if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          handleSelectCommand(filteredCommands[selectedCommandIndex]);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setInputText("");
        } else if (event.key === "Tab") {
          event.preventDefault();
          handleSelectCommand(filteredCommands[selectedCommandIndex]);
        }
        return;
      }

      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleSubmit();
      }
    },
    [isShowingCommands, filteredCommands, selectedCommandIndex, handleSelectCommand, handleSubmit],
  );

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(event.target.value);
    setSelectedCommandIndex(0);
    window.requestAnimationFrame(resizeTextarea);
  };

  const handleSuggestionClick = (suggestion: string) => {
    if (isTyping) return;
    void send(suggestion);
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 24 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-x-0 bottom-0 z-[60] flex h-[86dvh] flex-col overflow-hidden rounded-t-[var(--app-radius-card-lg)] border-t border-app-line bg-app-surface shadow-app-lg sm:inset-y-0 sm:left-auto sm:right-0 sm:h-dvh sm:w-[420px] sm:max-w-[calc(100vw-2rem)] sm:rounded-none sm:border-l sm:border-t-0"
        role="dialog"
        aria-modal="true"
        aria-label="Trợ lý AI"
      >
        {/* Clean flat header matching mockup 62 */}
        <header className="flex shrink-0 items-center gap-3 border-b border-app-line bg-app-surface px-5 py-4">
          <OwlBadge size={42} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-[16px] font-bold leading-tight text-app-ink">Cú</h2>
            <p className="mt-0.5 text-[13px] leading-snug text-app-ink-muted">Biết kế hoạch và tuần này của bạn</p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {showAssistantDebugUi ? (
              <button
                type="button"
                onClick={() => setShowDebugPanel(!showDebugPanel)}
                title="Quan sát chất lượng AI"
                className={`flex size-9 items-center justify-center rounded-control transition-colors ${
                  showDebugPanel
                    ? "bg-app-accent-soft text-app-accent"
                    : "text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                }`}
              >
                <BarChart3 size={18} aria-hidden="true" />
              </button>
            ) : null}
            {messages.length > 0 && !showDebugPanel ? (
              <button
                type="button"
                onClick={() => setIsClearHistoryOpen(true)}
                aria-label="Xóa lịch sử chat"
                className="flex size-9 items-center justify-center rounded-control text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex size-9 items-center justify-center rounded-control text-app-ink-muted transition-colors hover:bg-app-bg-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </header>

        {showDebugPanel ? (
          <div className="min-h-0 flex-1 overflow-hidden">
            <AssistantObservabilityPanel userId={userId} onClose={() => setShowDebugPanel(false)} />
          </div>
        ) : (
          <>
            {/* Message stream */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-app-surface px-5 py-5">
              {messages.length === 0 ? (
                <div className="flex flex-col gap-4">
                  <div className="max-w-[90%] rounded-[16px] rounded-bl-[4px] bg-app-bg-subtle px-4 py-3 text-[15px] leading-relaxed text-app-ink">
                    Chào bạn. Mình có thể giúp xem việc hôm nay, tiến độ tuần này, mục tiêu chính hoặc gợi ý nhật ký.
                  </div>
                  {suggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => handleSuggestionClick(suggestion)}
                          disabled={isTyping}
                          className="rounded-full border border-app-line bg-app-surface px-3.5 py-2 text-left text-[14px] font-medium text-app-ink transition-colors hover:border-app-accent hover:text-app-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {messages.map((message) => {
                    if (message.role === "assistant" && message.status === "streaming" && !message.content.trim()) {
                      return null;
                    }
                    return (
                      <div
                        key={message.id}
                        className={`flex flex-col ${message.role === "user" ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-[16px] px-4 py-3 text-[15px] leading-relaxed ${
                            message.role === "user"
                              ? "rounded-br-[4px] bg-app-accent-soft font-medium text-app-ink"
                              : "rounded-bl-[4px] bg-app-bg-subtle text-app-ink"
                          }`}
                        >
                          {message.role === "user" ? (
                            <span className="whitespace-pre-line break-words">
                              {message.content}
                              {message.status === "streaming" ? (
                                <span className="ml-0.5 inline-block h-4 w-1 translate-y-0.5 animate-pulse rounded-full bg-current" />
                              ) : null}
                            </span>
                          ) : (
                            <AssistantMessageContent content={message.content} status={message.status} />
                          )}
                        </div>

                        {message.role === "assistant" && message.status !== "streaming" && !message.isWelcome ? (
                          <>
                            {message.actions && message.actions.length > 0 ? (
                              <div className="mt-2.5 w-full space-y-2">
                                {message.actions.length > 1 ? (
                                  <div className="flex items-center justify-between rounded-control border border-app-line bg-app-bg-subtle px-3 py-2">
                                    <span className="text-[12px] font-semibold text-app-ink-muted">
                                      Chuỗi hành động ({message.actions.length})
                                    </span>
                                    <button
                                      type="button"
                                      className="rounded-control bg-app-accent px-2.5 py-1 text-[12px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover"
                                      onClick={() => handleExecuteAllActions(message.actions || [])}
                                    >
                                      Thực hiện tất cả
                                    </button>
                                  </div>
                                ) : null}
                                {message.actions.map((action) => (
                                  <AssistantActionCard
                                    key={action.id}
                                    action={action}
                                    onExecute={handleExecuteAction}
                                    onReject={handleRejectAction}
                                    status={actionStatus[action.id]?.status ?? "pending"}
                                    errorMessage={actionStatus[action.id]?.errorMessage}
                                    verified={actionStatus[action.id]?.verified}
                                    alreadyDone={actionStatus[action.id]?.alreadyDone}
                                  />
                                ))}
                              </div>
                            ) : null}

                            <div className="mt-1.5 flex w-fit items-center gap-1">
                              <button
                                type="button"
                                onClick={() => submitFeedback(message.id, "up")}
                                aria-label="Phản hồi tốt"
                                className={`rounded-full p-1.5 text-xs transition ${
                                  messageFeedback[message.id] === "up"
                                    ? "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300"
                                    : "text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                                }`}
                                disabled={messageFeedback[message.id] === "up"}
                              >
                                <ThumbsUp size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveFeedbackMessageId(
                                    activeFeedbackMessageId === message.id ? null : message.id,
                                  );
                                  setFeedbackReason("other");
                                  setFeedbackCorrection("");
                                }}
                                aria-label="Phản hồi tệ"
                                className={`rounded-full p-1.5 text-xs transition ${
                                  messageFeedback[message.id] === "down"
                                    ? "bg-app-status-error/15 text-app-status-error"
                                    : "text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-status-error"
                                }`}
                                disabled={messageFeedback[message.id] === "down"}
                              >
                                <ThumbsDown size={14} aria-hidden="true" />
                              </button>
                            </div>

                            {activeFeedbackMessageId === message.id ? (
                              <div className="mt-2 w-full rounded-control border border-app-line bg-app-bg-subtle p-3 text-xs space-y-2">
                                <div className="font-semibold text-app-ink">Gửi phản hồi chi tiết</div>
                                <label className="block text-app-ink-muted">
                                  Lý do:
                                  <select
                                    value={feedbackReason}
                                    onChange={(e) => setFeedbackReason(normalizeFeedbackReason(e.target.value))}
                                    className="ml-2 rounded border border-app-line bg-app-surface px-2 py-1 text-xs text-app-ink"
                                  >
                                    <option value="other">Lý do khác</option>
                                    <option value="too_long">Trả lời quá dài</option>
                                    <option value="wrong_action">Đề xuất sai hành động</option>
                                    <option value="wrong_context">Hiểu sai ngữ cảnh hiện tại</option>
                                    <option value="too_generic">Lời khuyên chung chung</option>
                                    <option value="unsafe">Nội dung không an toàn</option>
                                  </select>
                                </label>
                                <label className="block text-app-ink-muted">
                                  Ý kiến sửa đổi (tối đa 300 ký tự):
                                  <textarea
                                    value={feedbackCorrection}
                                    onChange={(e) => setFeedbackCorrection(e.target.value.slice(0, 300))}
                                    placeholder="Nên trả lời như thế nào..."
                                    rows={2}
                                    className="mt-1 w-full resize-none rounded border border-app-line bg-app-surface p-2 text-xs text-app-ink placeholder:text-app-ink-muted"
                                  />
                                </label>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveFeedbackMessageId(null);
                                      setFeedbackReason("other");
                                      setFeedbackCorrection("");
                                      submitFeedback(message.id, "down");
                                    }}
                                    className="rounded-control border border-app-line bg-app-surface px-2.5 py-1 text-app-ink-muted hover:text-app-ink"
                                  >
                                    Hủy
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      submitFeedback(message.id, "down", {
                                        reason: feedbackReason,
                                        correction: feedbackCorrection,
                                      });
                                      setActiveFeedbackMessageId(null);
                                      setFeedbackReason("other");
                                      setFeedbackCorrection("");
                                    }}
                                    className="rounded-control bg-app-status-error px-2.5 py-1 font-semibold text-white dark:text-[var(--app-ink-on-accent)]"
                                  >
                                    Gửi
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    );
                  })}

                  {/* Pending workflow confirmation card matching mockup 62 */}
                  {pendingWorkflow &&
                  (pendingWorkflow.status === "ready_for_confirmation" ||
                    pendingWorkflow.status === "executing" ||
                    pendingWorkflow.status === "needs_clarification" ||
                    pendingWorkflow.status === "failed" ||
                    pendingWorkflow.status === "completed") ? (
                    <div className="w-full rounded-card border border-app-line bg-app-surface p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-app-line pb-2.5">
                        <span className="text-[12px] font-semibold text-app-accent">
                          {getWorkflowTypeLabel(pendingWorkflow.type)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            pendingWorkflow.status === "ready_for_confirmation"
                              ? "bg-app-status-warning/15 text-app-ink"
                              : pendingWorkflow.status === "completed"
                                ? "bg-app-accent-soft text-app-accent"
                                : pendingWorkflow.status === "failed"
                                  ? "bg-app-status-error/12 text-app-status-error"
                                  : "bg-app-bg-subtle text-app-ink-muted"
                          }`}
                        >
                          {pendingWorkflow.status === "ready_for_confirmation"
                            ? "Chờ xác nhận"
                            : pendingWorkflow.status === "executing"
                              ? "Đang thực hiện"
                              : pendingWorkflow.status === "completed"
                                ? "Đã hoàn thành"
                                : pendingWorkflow.status === "failed"
                                  ? "Thất bại"
                                  : pendingWorkflow.status === "needs_clarification"
                                    ? "Thiếu thông tin"
                                    : pendingWorkflow.status}
                        </span>
                      </div>

                      {pendingWorkflow.summary ? (
                        <p className="text-[13px] text-app-ink-muted">{pendingWorkflow.summary}</p>
                      ) : null}

                      {pendingWorkflow.missingFields && pendingWorkflow.missingFields.length > 0 ? (
                        <div className="rounded-control border border-app-status-warning/35 bg-app-status-warning/12 p-3 space-y-1 text-[13px]">
                          <p className="font-semibold text-app-ink">Thông tin còn thiếu:</p>
                          <ul className="list-inside list-disc text-app-ink-soft space-y-0.5">
                            {pendingWorkflow.missingFields.map((field) => (
                              <li key={field}>
                                {field === "title"
                                  ? "Tiêu đề mục tiêu"
                                  : field === "category"
                                    ? "Lĩnh vực"
                                    : field === "deadline"
                                      ? "Hạn chót"
                                      : field === "goal"
                                        ? "Mục tiêu liên kết"
                                        : field}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {pendingWorkflow.proposedActions && pendingWorkflow.proposedActions.length > 0 ? (
                        <div className="divide-y divide-app-line">
                          {pendingWorkflow.proposedActions.map((action) => {
                            const execRes = pendingWorkflow.executionResults?.find((r) => r.actionId === action.id);
                            return (
                              <div key={action.id} className="py-2.5 first:pt-0 last:pb-0 text-[13px]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-app-ink">{action.label}</span>
                                  {execRes ? (
                                    <span
                                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                        execRes.status === "success"
                                          ? "bg-app-accent-soft text-app-accent"
                                          : execRes.status === "alreadyDone"
                                            ? "bg-app-bg-subtle text-app-ink-muted"
                                            : "bg-app-status-error/12 text-app-status-error"
                                      }`}
                                    >
                                      {execRes.status === "success"
                                        ? "Đã xong"
                                        : execRes.status === "alreadyDone"
                                          ? "Đã làm trước đó"
                                          : "Thất bại"}
                                    </span>
                                  ) : (
                                    <span className="shrink-0 text-[11px] text-app-ink-muted">Đang chờ</span>
                                  )}
                                </div>
                                {renderActionPreview(action)}
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      {pendingWorkflow.status === "ready_for_confirmation" ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            className="min-h-10 flex-1 rounded-control bg-app-accent px-4 py-2 text-[14px] font-semibold text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover"
                            onClick={() => send("Đồng ý")}
                          >
                            Xác nhận thực hiện
                          </button>
                          <button
                            type="button"
                            className="min-h-10 rounded-control border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle"
                            onClick={() => send("Hủy")}
                          >
                            Hủy bỏ
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {isTyping ? (
                    <div className="flex justify-start" role="status" aria-label="Trợ lý đang trả lời">
                      <div className="rounded-[16px] rounded-bl-[4px] bg-app-bg-subtle px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="size-2 animate-[bounce_1.4s_infinite_ease-in-out] rounded-full bg-app-accent"
                            style={{ animationDelay: "-0.32s" }}
                          />
                          <span
                            className="size-2 animate-[bounce_1.4s_infinite_ease-in-out] rounded-full bg-app-accent"
                            style={{ animationDelay: "-0.16s" }}
                          />
                          <span className="size-2 animate-[bounce_1.4s_infinite_ease-in-out] rounded-full bg-app-accent" />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {error && !isTyping ? (
                    <div className="flex justify-start">
                      <div className="max-w-[88%] rounded-[14px] border border-app-status-error/30 bg-app-status-error/10 px-4 py-3 text-[14px] text-app-status-error">
                        <p>{error.message}</p>
                        <button
                          type="button"
                          onClick={retry}
                          className="mt-1.5 text-[13px] font-semibold underline underline-offset-2 hover:opacity-80"
                        >
                          Thử lại
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {renderSyncStatus()}

            {/* Composer footer matching mockup 62 */}
            <div className="shrink-0 space-y-2.5 border-t border-app-line bg-app-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {messages.length > 0 && suggestions.length > 0
                ? (() => {
                    const remainingSuggestions = suggestions
                      .filter((s) => !messages.some((m) => m.role === "user" && m.content.trim() === s))
                      .slice(0, 2);
                    if (remainingSuggestions.length === 0) return null;
                    return (
                      <div className="hidden flex-wrap gap-2 sm:flex">
                        {remainingSuggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => handleSuggestionClick(suggestion)}
                            disabled={isTyping}
                            className="rounded-full border border-app-line bg-app-surface px-3 py-1.5 text-[13px] font-medium text-app-ink transition-colors hover:border-app-accent hover:text-app-accent disabled:opacity-50"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    );
                  })()
                : null}

              <div className="relative">
                {isShowingCommands ? (
                  <div
                    ref={dropdownRef}
                    className="absolute bottom-full left-0 right-0 z-10 mb-2 max-h-60 overflow-y-auto rounded-card border border-app-line bg-app-surface p-1 shadow-app-md"
                  >
                    {filteredCommands.map((cmd, idx) => (
                      <button
                        key={cmd.command}
                        type="button"
                        onClick={() => handleSelectCommand(cmd)}
                        onMouseEnter={() => setSelectedCommandIndex(idx)}
                        className={`flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm transition-colors ${
                          idx === selectedCommandIndex
                            ? "bg-app-accent-soft font-semibold text-app-accent"
                            : "text-app-ink hover:bg-app-bg-subtle"
                        }`}
                      >
                        <span className="rounded bg-app-bg-subtle px-1.5 py-0.5 font-mono text-xs text-app-accent">
                          {cmd.command}
                        </span>
                        <span className="flex-1 text-app-ink-muted">{cmd.description}</span>
                      </button>
                    ))}
                  </div>
                ) : null}

                {isSpeechListening ? (
                  <div className="px-1 pb-1 text-xs font-medium italic text-app-accent">
                    {interimTranscript ? `Đang nghe: ${interimTranscript}...` : "Đang lắng nghe..."}
                  </div>
                ) : null}
                {speechError ? (
                  <div className="px-1 pb-1 text-xs font-medium text-app-status-error">{speechError}</div>
                ) : null}

                <div className="flex items-end gap-1.5 rounded-[12px] border border-app-line bg-app-surface py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-app-accent focus-within:ring-2 focus-within:ring-app-accent/25">
                  <textarea
                    ref={textareaRef}
                    value={inputText}
                    onChange={handleChange}
                    onKeyDown={handleKeyDownWithCommands}
                    placeholder={isTyping ? "Đợi trợ lý xong rồi gõ nhé..." : "Nhập tin nhắn..."}
                    rows={1}
                    disabled={isTyping}
                    className="flex-1 resize-none border-0 bg-transparent py-2 text-[15px] text-app-ink placeholder:text-app-ink-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed"
                    style={{ maxHeight: "84px", minHeight: "36px" }}
                  />

                  {!isTyping ? (
                    <button
                      type="button"
                      disabled={!isSpeechSupported}
                      onClick={isSpeechListening ? stopSpeechListening : startSpeechListening}
                      className={`flex size-9 shrink-0 items-center justify-center rounded-[9px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35 disabled:cursor-not-allowed disabled:opacity-40 ${
                        isSpeechListening
                          ? "bg-app-status-error/15 text-app-status-error"
                          : "text-app-ink-muted hover:bg-app-bg-subtle hover:text-app-ink"
                      }`}
                      title={
                        !isSpeechSupported
                          ? "Trình duyệt này không hỗ trợ nhập giọng nói"
                          : isSpeechListening
                            ? "Dừng nghe giọng nói"
                            : "Nhập bằng giọng nói (tiếng Việt)"
                      }
                      aria-label={
                        !isSpeechSupported
                          ? "Trình duyệt không hỗ trợ"
                          : isSpeechListening
                            ? "Dừng nghe"
                            : "Nhập bằng giọng nói"
                      }
                    >
                      {isSpeechListening ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
                    </button>
                  ) : null}

                  {isTyping ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-app-status-error/15 text-app-status-error transition-colors hover:bg-app-status-error/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-error/35"
                      aria-label="Dừng"
                    >
                      <Square size={16} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={!inputText.trim()}
                      className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-app-accent text-[var(--app-ink-on-accent)] transition-colors hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Gửi"
                    >
                      <ArrowUp size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </motion.div>

      <AlertDialog open={isClearHistoryOpen} onOpenChange={setIsClearHistoryOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa lịch sử trò chuyện?</AlertDialogTitle>
            <AlertDialogDescription>
              Toàn bộ lịch sử tin nhắn với Cú trên thiết bị này sẽ bị xóa và không khôi phục được.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ lại</AlertDialogCancel>
            <AlertDialogAction
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
              onClick={() => {
                clearHistory();
                setIsClearHistoryOpen(false);
              }}
            >
              Xóa lịch sử
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
