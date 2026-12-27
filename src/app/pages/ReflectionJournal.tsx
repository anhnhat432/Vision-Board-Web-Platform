import {
  ChevronRight,
  Frown,
  Heart,
  Lightbulb,
  Meh,
  MoreVertical,
  Search,
  Smile,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { EmptyState } from "@/app/components/states/EmptyState";
import { ScreenStateView } from "@/app/components/states/ScreenStateView";
import { useScreenDataState } from "@/app/components/states/useScreenDataState";
import { TabErrorBoundary } from "@/app/components/TabErrorBoundary";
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Skeleton } from "../components/ui/skeleton";
import { Textarea } from "../components/ui/textarea";
import { cn } from "../components/ui/utils";
import { useSetAssistantPageContext } from "../features/assistant/AssistantPageContextProvider";
import { type ReflectionDraft, useReflectionDraft } from "../hooks/useReflectionDraft";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import {
  celebrateAchievementUnlock,
  celebrateSpotlight,
  getAchievementCelebrationCopy,
  getUnlockedAchievements,
} from "../utils/experience";
import {
  APP_STORAGE_KEYS,
  addReflection,
  deleteReflection,
  updateReflection,
  formatCalendarDate,
  formatDateInputValue,
  getActiveTwelveWeekGoal,
  getReviewDayLabel,
  getTwelveWeekCurrentWeek,
  getTwelveWeekWeekRange,
  getUserData,
  isTwelveWeekReviewDueToday,
  parseCalendarDate,
  saveUserData,
  sortReflectionsByDateDesc,
} from "../utils/storage";
import { getTwelveWeekReviewDateInWeek } from "../utils/storage-twelve-week";
import { formatDisplayDate } from "../utils/storage-date-utils";

type MoodValue = "happy" | "neutral" | "sad" | "";

const EMPTY_PROMPTS = [
  { text: "Hôm nay mình học được gì?", icon: Lightbulb },
  { text: "Điều nào khiến hôm nay nhẹ hơn?", icon: Heart },
  { text: "Tuần tới mình muốn làm tốt hơn việc gì?", icon: TrendingUp },
] as const;

const DAY_SHORT_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

const MOOD_LABELS: Record<Exclude<MoodValue, "">, string> = {
  happy: "Vui vẻ",
  neutral: "Bình thường",
  sad: "Suy tư",
};

function getReflectionMetadataLine(reflection: {
  entryType?: string;
  linkedWeekNumber?: number;
  mood?: string;
}): string | null {
  const parts: string[] = [];
  if (reflection.entryType === "weekly-review") {
    parts.push(reflection.linkedWeekNumber ? `Đánh giá tuần ${reflection.linkedWeekNumber}` : "Đánh giá tuần");
  }
  if (reflection.mood && reflection.mood in MOOD_LABELS) {
    parts.push(MOOD_LABELS[reflection.mood as Exclude<MoodValue, "">]);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function createEmptyReflectionInput() {
  return {
    title: "",
    content: "",
    mood: "" as MoodValue,
    date: formatDateInputValue(new Date()),
  };
}

function formatDraftSavedTime(savedAt: string) {
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return "không rõ giờ";
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function getReflectionTitleFromContent(content: string) {
  const firstLine = content.trim().split(/\r?\n/)[0]?.trim() ?? "";
  if (!firstLine) return "Nhật ký chưa đặt tên";
  return firstLine.length > 64 ? `${firstLine.slice(0, 61)}...` : firstLine;
}

function formatDayMonth(dateStr: string | undefined): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getDate()}/${parsed.getMonth() + 1}`;
}

export function ReflectionJournal() {
  return (
    <TabErrorBoundary fallbackTitle="Trang Nhật ký gặp lỗi">
      <ReflectionJournalContent />
    </TabErrorBoundary>
  );
}

function ReflectionJournalContent() {
  const navigate = useNavigate();
  const { userData, reloadUserData } = useSyncedUserData();
  const { clearDraft, loadDraft, saveDraft } = useReflectionDraft();

  const [quickContent, setQuickContent] = useState("");
  const [quickMood, setQuickMood] = useState<MoodValue>("");
  const [pendingReflectionDraft, setPendingReflectionDraft] = useState<ReflectionDraft | null>(() => loadDraft());
  const quickTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [isEditorDialogOpen, setIsEditorDialogOpen] = useState(false);
  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(null);
  const [dialogReflection, setDialogReflection] = useState(() => createEmptyReflectionInput());
  const [reflectionToDelete, setReflectionToDelete] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMood, setFilterMood] = useState<MoodValue>("");
  const [filterType, setFilterType] = useState<"all" | "weekly-review" | "freeform">("all");

  useSetAssistantPageContext({
    pageType: "reflection",
    hint: "Đang viết nhật ký",
  });

  useEffect(() => {
    setPendingReflectionDraft(loadDraft());
  }, [loadDraft]);

  const handleRestoreDraft = () => {
    if (!pendingReflectionDraft) return;
    setQuickContent(pendingReflectionDraft.content);
    setPendingReflectionDraft(null);
    quickTextareaRef.current?.focus();
  };

  const handleIgnoreDraft = () => {
    clearDraft();
    setPendingReflectionDraft(null);
  };

  const handleQuickContentChange = (content: string) => {
    setQuickContent(content);
    saveDraft(content);
  };

  const persistReflectionEntry = (entry: { title: string; content: string; mood: MoodValue; date: string }) => {
    const trimmedContent = entry.content.trim();
    if (!trimmedContent) return false;
    const trimmedTitle = entry.title.trim() || getReflectionTitleFromContent(trimmedContent);
    const beforeData = userData ?? getUserData();

    addReflection({
      title: trimmedTitle,
      content: trimmedContent,
      mood: entry.mood,
      date: entry.date,
    });

    const afterData = getUserData();
    const unlockedAchievements = getUnlockedAchievements(beforeData.achievements, afterData.achievements);
    const achievementCopy = getAchievementCelebrationCopy(unlockedAchievements);

    celebrateSpotlight({ x: 0.8, y: 0.16 });
    if (achievementCopy) {
      window.setTimeout(() => {
        celebrateAchievementUnlock({ x: 0.5, y: 0.16 });
      }, 140);
    }

    toast.success("Một trang mới đã được giữ lại.", {
      description: achievementCopy?.title
        ? `${achievementCopy.title}. ${achievementCopy.description}`
        : "Suy nghĩ và bài học hôm nay đã được lưu lại.",
    });

    clearDraft();
    setPendingReflectionDraft(null);
    reloadUserData();
    return true;
  };

  const handleSaveQuickReflection = () => {
    const saved = persistReflectionEntry({
      title: getReflectionTitleFromContent(quickContent),
      content: quickContent,
      mood: quickMood,
      date: formatDateInputValue(new Date()),
    });
    if (saved) {
      setQuickContent("");
      setQuickMood("");
    }
  };

  const handleSaveDialogReflection = () => {
    const trimmedContent = dialogReflection.content.trim();
    if (!trimmedContent) return;

    if (editingReflectionId) {
      const trimmedTitle = dialogReflection.title.trim() || getReflectionTitleFromContent(trimmedContent);
      const updated = updateReflection(editingReflectionId, {
        title: trimmedTitle,
        content: trimmedContent,
        mood: dialogReflection.mood,
        date: dialogReflection.date,
      });
      if (updated) {
        toast.success("Đã lưu thay đổi nhật ký.");
        reloadUserData();
        setEditingReflectionId(null);
        setDialogReflection(createEmptyReflectionInput());
        setIsEditorDialogOpen(false);
      }
      return;
    }

    const saved = persistReflectionEntry(dialogReflection);
    if (saved) {
      setDialogReflection(createEmptyReflectionInput());
      setIsEditorDialogOpen(false);
    }
  };

  const confirmDeleteReflection = () => {
    if (!reflectionToDelete) return;
    const snapshot = getUserData();
    deleteReflection(reflectionToDelete);
    setReflectionToDelete(null);
    reloadUserData();
    toast.success("Trang nhật ký đã được xóa.", {
      action: {
        label: "Hoàn tác",
        onClick: () => {
          saveUserData(snapshot);
          reloadUserData();
          toast.info("Đã khôi phục trang nhật ký.");
        },
      },
    });
  };

  const sortedReflections = useMemo(
    () => (userData ? sortReflectionsByDateDesc(userData.reflections) : []),
    [userData],
  );
  const goalsById = useMemo(() => new Map((userData?.goals ?? []).map((goal) => [goal.id, goal])), [userData]);

  const monthlyCount = useMemo(() => {
    if (!userData) return 0;
    const now = new Date();
    return sortedReflections.filter((reflection) => {
      const date = parseCalendarDate(reflection.date);
      return Boolean(date && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear());
    }).length;
  }, [sortedReflections, userData]);

  const weeklyReviewCount = useMemo(
    () => sortedReflections.filter((reflection) => reflection.entryType === "weekly-review").length,
    [sortedReflections],
  );
  const hasReflections = sortedReflections.length > 0;

  const [journalLoadFailed, setJournalLoadFailed] = useState(false);
  const handleJournalRetry = useCallback(() => {
    setJournalLoadFailed(false);
    reloadUserData();
  }, [reloadUserData]);

  const journalScreenState = useScreenDataState({
    status: journalLoadFailed ? "error" : userData ? "ready" : "loading",
    isEmpty: sortedReflections.length === 0,
    onRetry: handleJournalRetry,
  });

  const activeGoal = useMemo(() => (userData ? getActiveTwelveWeekGoal(userData.goals) : null), [userData]);
  const activeWeekInfo = useMemo(() => {
    if (!activeGoal?.twelveWeekSystem) return null;
    const system = activeGoal.twelveWeekSystem;
    const weekNumber = getTwelveWeekCurrentWeek(system);
    const range = getTwelveWeekWeekRange(system, weekNumber);
    const reviewDate = getTwelveWeekReviewDateInWeek(range, system.reviewDay);
    const isReviewed = system.weeklyReviews.some((review) => review.weekNumber === weekNumber && review.reviewCompleted);
    const isTodayReviewDay = isTwelveWeekReviewDueToday(system);
    const entriesInRange = range
      ? sortedReflections.filter((item) => item.date >= range.start && item.date <= range.end).length
      : sortedReflections.length;
    const reviewState: "reviewed" | "due-today" | "upcoming" = isReviewed
      ? "reviewed"
      : isTodayReviewDay
        ? "due-today"
        : "upcoming";
    return {
      weekNumber,
      reviewDayLabel: getReviewDayLabel(system.reviewDay),
      reviewDateShort: formatDayMonth(reviewDate ?? range?.end),
      entriesInRange,
      reviewState,
    };
  }, [activeGoal, sortedReflections]);

  const journalStreak = useMemo(() => {
    if (!userData || userData.reflections.length === 0) return 0;
    const sorted = [...userData.reflections].sort((a, b) => b.date.localeCompare(a.date));
    const dates = [...new Set(sorted.map((r) => r.date.slice(0, 10)))];
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    if (dates[0] !== todayKey && dates[0] !== yesterdayKey) return 0;
    let streak = 0;
    const check = new Date(dates[0]);
    for (const date of dates) {
      const expected = `${check.getFullYear()}-${String(check.getMonth() + 1).padStart(2, "0")}-${String(check.getDate()).padStart(2, "0")}`;
      if (date !== expected) break;
      streak += 1;
      check.setDate(check.getDate() - 1);
    }
    return streak;
  }, [userData]);

  const filteredReflections = useMemo(() => {
    let result = sortedReflections;
    if (filterType !== "all") result = result.filter((r) => r.entryType === filterType);
    if (filterMood) result = result.filter((r) => r.mood === filterMood);
    if (searchQuery.trim()) {
      const lower = searchQuery.toLowerCase();
      result = result.filter((r) => r.title.toLowerCase().includes(lower) || r.content.toLowerCase().includes(lower));
    }
    return result;
  }, [sortedReflections, filterMood, filterType, searchQuery]);

  // Group reflections by calendar month matching mockup 33 ("Tháng 12", ...)
  const groupedByMonth = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: typeof filteredReflections }> = [];
    const byKey = new Map<string, (typeof groups)[number]>();
    for (const item of filteredReflections) {
      const parsed = parseCalendarDate(item.date);
      const key = parsed ? `${parsed.getFullYear()}-${parsed.getMonth() + 1}` : "other";
      const label = parsed ? `Tháng ${parsed.getMonth() + 1}` : "Ghi chép khác";
      let group = byKey.get(key);
      if (!group) {
        group = { key, label, items: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [filteredReflections]);

  const openLinkedCycle = (goalId?: string) => {
    if (!goalId) return;
    localStorage.setItem(APP_STORAGE_KEYS.latest12WeekGoalId, goalId);
    localStorage.setItem(APP_STORAGE_KEYS.latest12WeekSystemGoalId, goalId);
    navigate("/12-week-system");
  };

  if (!userData) return <ReflectionJournalSkeleton />;

  const isAllFilterActive = filterType === "all" && filterMood === "";

  const chipClass = (active: boolean) =>
    cn(
      "inline-flex min-h-10 items-center justify-center rounded-full border px-4 py-1.5 text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
      active
        ? "border-app-ink bg-app-ink text-app-surface"
        : "border-app-line bg-app-surface text-app-ink hover:border-app-accent/40",
    );

  return (
    <div className="mx-auto flex w-full max-w-[1192px] min-w-0 flex-col gap-6 px-5 pb-12 pt-5 lg:gap-7 lg:px-12 lg:pb-16 lg:pt-8">
      <ScreenGuide {...SCREEN_GUIDES.reflectionJournal} />
      <AlertDialog
        open={Boolean(reflectionToDelete)}
        onOpenChange={(open) => {
          if (!open) setReflectionToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa nhật ký này?</AlertDialogTitle>
            <AlertDialogDescription>
              Hành động này không thể hoàn tác. Bài viết sẽ bị xóa vĩnh viễn khỏi hành trình của bạn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteReflection}
              className="bg-app-status-error text-white hover:bg-app-status-error/90 dark:text-[var(--app-ink-on-accent)]"
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit / Full composer dialog */}
      <Dialog
        open={isEditorDialogOpen}
        onOpenChange={(open) => {
          setIsEditorDialogOpen(open);
          if (!open) {
            setEditingReflectionId(null);
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto rounded-card">
          <DialogHeader>
            <DialogTitle className="font-serif text-[20px] font-bold text-app-ink">
              {editingReflectionId ? "Sửa nhật ký" : "Viết nhật ký mới"}
            </DialogTitle>
            <DialogDescription className="text-[14px] text-app-ink-muted">
              {editingReflectionId
                ? "Cập nhật ngày, tiêu đề, tâm trạng hoặc nội dung trang nhật ký này."
                : "Chỉnh ngày, tiêu đề và ghi lại suy nghĩ của bạn."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reflection-date">Ngày</Label>
                <Input
                  id="reflection-date"
                  type="date"
                  value={dialogReflection.date}
                  onChange={(event) => setDialogReflection({ ...dialogReflection, date: event.target.value })}
                />
                {dialogReflection.date ? (
                  <p className="text-[12px] text-app-ink-muted">Đã chọn: {formatDisplayDate(dialogReflection.date)}</p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reflection-title">Tiêu đề</Label>
                <Input
                  id="reflection-title"
                  placeholder="Ví dụ: Tuần 2 nhẹ hơn nhờ viết buổi sáng"
                  value={dialogReflection.title}
                  onChange={(event) => setDialogReflection({ ...dialogReflection, title: event.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reflection-dialog-content">Nội dung</Label>
              <Textarea
                id="reflection-dialog-content"
                rows={5}
                placeholder="Viết về trải nghiệm, bài học hoặc cảm nhận hôm nay..."
                value={dialogReflection.content}
                onChange={(event) => {
                  const nextContent = event.target.value;
                  setDialogReflection({ ...dialogReflection, content: nextContent });
                  if (!editingReflectionId) {
                    saveDraft(nextContent);
                  }
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                {(
                  [
                    { value: "happy" as MoodValue, label: "Vui vẻ", icon: Smile },
                    { value: "neutral" as MoodValue, label: "Bình thường", icon: Meh },
                    { value: "sad" as MoodValue, label: "Suy tư", icon: Frown },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = dialogReflection.mood === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setDialogReflection({
                          ...dialogReflection,
                          mood: active ? "" : item.value,
                        })
                      }
                      className={cn(
                        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors",
                        active
                          ? "border-app-accent bg-app-accent-soft text-app-accent"
                          : "border-app-line bg-app-surface text-app-ink-muted hover:text-app-ink",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <Button
                type="button"
                disabled={!dialogReflection.content.trim()}
                onClick={handleSaveDialogReflection}
                className="min-h-11 bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
              >
                {editingReflectionId ? "Lưu thay đổi" : "Lưu nhật ký"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Page Header matching mockup 33 */}
      <header className="space-y-1">
        <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Nhật ký
        </h1>
        <p className="text-[15px] text-app-ink-muted">Vài dòng mỗi ngày để cuối tuần có cái nhìn lại.</p>
      </header>

      {/* Main 2-column layout matching mockup 33 */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Left column: Prompt / Quick composer + Search/Filters + Entries */}
        <section
          data-reflection-section="prompt"
          aria-labelledby="reflection-prompt-heading"
          className="min-w-0 space-y-5"
        >
          <ScreenStateView
            state={journalScreenState.kind}
            onRetry={journalScreenState.retry}
            errorDescription="Chưa tải được nhật ký. Dữ liệu cục bộ của bạn vẫn được giữ nguyên. Hãy thử lại."
            loadingFallback={<ReflectionListSkeleton />}
            empty={
              <div className="space-y-6">
                {/* Empty quick composer card matching mockup 33-nhat-ky-trong */}
                <div className="space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6">
                  <h2 id="reflection-prompt-heading" className="font-serif text-[20px] font-bold text-app-ink">
                    Viết dòng đầu tiên
                  </h2>

                  {pendingReflectionDraft ? (
                    <div className="flex flex-col gap-3 rounded-control border border-app-line bg-app-bg-subtle p-3.5 text-[14px] text-app-ink sm:flex-row sm:items-center sm:justify-between">
                      <p>Tìm thấy bản nháp chưa lưu lúc {formatDraftSavedTime(pendingReflectionDraft.savedAt)}.</p>
                      <div className="flex gap-2">
                        <Button type="button" size="sm" className="min-h-11" onClick={handleRestoreDraft}>
                          Khôi phục
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={handleIgnoreDraft}>
                          Bỏ qua
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <Textarea
                    ref={quickTextareaRef}
                    id="reflection-content"
                    aria-label="Nội dung nhật ký"
                    placeholder="Hôm nay mình nhận ra"
                    value={quickContent}
                    onChange={(event) => handleQuickContentChange(event.target.value)}
                    onKeyDown={(event) => {
                      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                        event.preventDefault();
                        handleSaveQuickReflection();
                      }
                    }}
                    className="min-h-[96px] rounded-control border-app-line bg-app-surface text-[15px]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      disabled={!quickContent.trim()}
                      onClick={handleSaveQuickReflection}
                      className="min-h-11 bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                    >
                      Lưu
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReflectionId(null);
                        setDialogReflection({
                          ...createEmptyReflectionInput(),
                          content: quickContent,
                          title: quickContent ? getReflectionTitleFromContent(quickContent) : "",
                          mood: quickMood,
                        });
                        setIsEditorDialogOpen(true);
                      }}
                      className="text-[13px] font-semibold text-app-ink-muted hover:text-app-accent hover:underline"
                    >
                      Chọn ngày &amp; tiêu đề
                    </button>
                  </div>
                </div>

                {/* 3 starter prompts list matching mockup 33-nhat-ky-trong */}
                <div className="space-y-3">
                  <h3 className="font-serif text-[20px] font-bold text-app-ink">Chưa biết viết gì? Chọn một câu</h3>
                  <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
                    {EMPTY_PROMPTS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.text}
                          type="button"
                          onClick={() => {
                            const nextText = quickContent ? `${quickContent}\n\n${item.text} ` : `${item.text} `;
                            handleQuickContentChange(nextText);
                            quickTextareaRef.current?.focus();
                          }}
                          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40 sm:px-5"
                        >
                          <span className="flex min-w-0 items-center gap-3.5">
                            <Icon className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
                            <span className="text-[15px] font-semibold text-app-ink">{item.text}</span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-app-ink-muted" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            }
          >
            {/* Ready state: Quick composer + Search + Single filter chip row + Monthly grouped entries */}
            <div className="space-y-5">
              <div className="space-y-4 rounded-card border border-app-line bg-app-surface p-5 sm:p-6">
                <h2 id="reflection-prompt-heading" className="font-serif text-[20px] font-bold text-app-ink">
                  Hôm nay bạn học được gì?
                </h2>

                {pendingReflectionDraft ? (
                  <div className="flex flex-col gap-3 rounded-control border border-app-line bg-app-bg-subtle p-3.5 text-[14px] text-app-ink sm:flex-row sm:items-center sm:justify-between">
                    <p>Tìm thấy bản nháp chưa lưu lúc {formatDraftSavedTime(pendingReflectionDraft.savedAt)}.</p>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" className="min-h-11" onClick={handleRestoreDraft}>
                        Khôi phục
                      </Button>
                      <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={handleIgnoreDraft}>
                        Bỏ qua
                      </Button>
                    </div>
                  </div>
                ) : null}

                <Textarea
                  ref={quickTextareaRef}
                  id="reflection-content"
                  aria-label="Nội dung nhật ký"
                  placeholder="Viết một dòng cũng được"
                  value={quickContent}
                  onChange={(event) => handleQuickContentChange(event.target.value)}
                  onKeyDown={(event) => {
                    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                      event.preventDefault();
                      handleSaveQuickReflection();
                    }
                  }}
                  className="min-h-[88px] rounded-control border-app-line bg-app-surface text-[15px]"
                />

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <fieldset className="m-0 flex items-center gap-1.5 border-0 p-0" aria-label="Chọn tâm trạng">
                      {(
                        [
                          { value: "happy" as MoodValue, label: "Vui vẻ", icon: Smile },
                          { value: "neutral" as MoodValue, label: "Bình thường", icon: Meh },
                          { value: "sad" as MoodValue, label: "Suy tư", icon: Frown },
                        ] as const
                      ).map((item) => {
                        const Icon = item.icon;
                        const active = quickMood === item.value;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            aria-label={item.label}
                            aria-pressed={active}
                            onClick={() => setQuickMood((current) => (current === item.value ? "" : item.value))}
                            className={cn(
                              "flex size-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                              active ? "bg-app-accent-soft text-app-accent" : "text-app-ink-muted hover:text-app-ink",
                            )}
                          >
                            <Icon className="size-7" strokeWidth={active ? 2 : 1.7} aria-hidden="true" />
                          </button>
                        );
                      })}
                    </fieldset>

                    <div className="flex shrink-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReflectionId(null);
                          setDialogReflection({
                            ...createEmptyReflectionInput(),
                            content: quickContent,
                            title: quickContent ? getReflectionTitleFromContent(quickContent) : "",
                            mood: quickMood,
                          });
                          setIsEditorDialogOpen(true);
                        }}
                        className="hidden text-[13px] font-semibold text-app-ink-muted hover:text-app-accent hover:underline sm:inline-block"
                      >
                        Chọn ngày &amp; tiêu đề
                      </button>
                      <Button
                        type="button"
                        disabled={!quickContent.trim()}
                        onClick={handleSaveQuickReflection}
                        className="min-h-10 bg-app-accent px-5 text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                      >
                        Lưu
                      </Button>
                    </div>
                  </div>

                  <div className="sm:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReflectionId(null);
                        setDialogReflection({
                          ...createEmptyReflectionInput(),
                          content: quickContent,
                          title: quickContent ? getReflectionTitleFromContent(quickContent) : "",
                          mood: quickMood,
                        });
                        setIsEditorDialogOpen(true);
                      }}
                      className="text-[13px] font-semibold text-app-ink-muted hover:text-app-accent hover:underline"
                    >
                      Chọn ngày &amp; tiêu đề
                    </button>
                  </div>
                </div>
              </div>

              {/* Search + single row filter chips matching mockup 33 */}
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-app-ink-muted"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    aria-label="Tìm trong nhật ký"
                    placeholder="Tìm trong nhật ký"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className="min-h-12 rounded-control border-app-line bg-app-surface pl-11 text-[15px] placeholder:text-app-ink-muted"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={isAllFilterActive}
                    onClick={() => {
                      setFilterType("all");
                      setFilterMood("");
                    }}
                    className={chipClass(isAllFilterActive)}
                  >
                    Tất cả
                  </button>
                  <button
                    type="button"
                    aria-pressed={filterType === "weekly-review"}
                    onClick={() => setFilterType((prev) => (prev === "weekly-review" ? "all" : "weekly-review"))}
                    className={chipClass(filterType === "weekly-review")}
                  >
                    Đánh giá tuần
                  </button>
                  <button
                    type="button"
                    aria-pressed={filterType === "freeform"}
                    onClick={() => setFilterType((prev) => (prev === "freeform" ? "all" : "freeform"))}
                    className={chipClass(filterType === "freeform")}
                  >
                    Tự do
                  </button>
                  {(
                    [
                      { value: "happy" as MoodValue, label: "Vui vẻ" },
                      { value: "neutral" as MoodValue, label: "Bình thường" },
                      { value: "sad" as MoodValue, label: "Suy tư" },
                    ] as const
                  ).map((mood) => (
                    <button
                      key={mood.value}
                      type="button"
                      aria-pressed={filterMood === mood.value}
                      onClick={() => setFilterMood((prev) => (prev === mood.value ? "" : mood.value))}
                      className={chipClass(filterMood === mood.value)}
                    >
                      {mood.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Monthly grouped entries matching mockup 33 */}
              <div id="journal-entries" className="space-y-5">
                {groupedByMonth.map((group) => (
                  <div key={group.key} className="space-y-3">
                    <h3 className="font-serif text-[20px] font-bold text-app-ink">{group.label}</h3>
                    <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
                      {group.items.map((reflection) => {
                        const parsedDate = parseCalendarDate(reflection.date);
                        const dayNum = parsedDate ? parsedDate.getDate() : "--";
                        const weekdayShort = parsedDate ? DAY_SHORT_VI[parsedDate.getDay()] : "";
                        const linkedGoal = reflection.linkedGoalId ? goalsById.get(reflection.linkedGoalId) : null;
                        const metadataLine = getReflectionMetadataLine(reflection);

                        return (
                          <article key={reflection.id} className="flex items-start gap-4 px-4 py-4 sm:px-5">
                            <div className="w-9 shrink-0 pt-0.5 text-center">
                              <p className="font-serif text-[20px] font-bold leading-none text-app-ink tabular-nums">
                                {dayNum}
                              </p>
                              <p className="mt-1 text-[12px] font-medium text-app-ink-muted">{weekdayShort}</p>
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <h4 className="break-words text-[15px] font-semibold leading-snug text-app-ink">
                                {reflection.title}
                              </h4>
                              {metadataLine ? (
                                <p className="text-[12px] font-medium text-app-ink-muted">{metadataLine}</p>
                              ) : null}
                              <p className="whitespace-pre-line break-words text-[14px] leading-relaxed text-app-ink-muted">
                                {reflection.content}
                              </p>
                              {linkedGoal ? (
                                <button
                                  type="button"
                                  onClick={() => openLinkedCycle(reflection.linkedGoalId)}
                                  className="mt-1 inline-block text-[13px] font-semibold text-app-accent hover:underline"
                                >
                                  Mở chu kỳ liên quan
                                </button>
                              ) : null}
                            </div>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Mở tùy chọn cho nhật ký ${reflection.title || formatCalendarDate(reflection.date)}`}
                                  className="size-9 shrink-0 text-app-ink-muted hover:text-app-ink"
                                >
                                  <MoreVertical className="size-4" aria-hidden="true" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingReflectionId(reflection.id);
                                    setDialogReflection({
                                      title: reflection.title,
                                      content: reflection.content,
                                      mood: (reflection.mood || "") as MoodValue,
                                      date: reflection.date,
                                    });
                                    setIsEditorDialogOpen(true);
                                  }}
                                >
                                  Chỉnh sửa
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setReflectionToDelete(reflection.id)}
                                  className="text-app-status-error focus:text-app-status-error"
                                >
                                  Xóa
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {filteredReflections.length === 0 && sortedReflections.length > 0 ? (
                  <EmptyState
                    variant="dashed"
                    title="Không tìm thấy kết quả"
                    description="Thử đổi bộ lọc hoặc từ khóa tìm kiếm để xem lại các ghi chép khác."
                  />
                ) : null}
              </div>
            </div>
          </ScreenStateView>
        </section>

        {/* Right column: Photo + Weekly review card + Journal stats matching mockup 33 */}
        <section
          data-reflection-section="progress"
          aria-labelledby="reflection-progress-heading"
          className="min-w-0 space-y-5 border-t border-app-line pt-6 lg:border-t-0 lg:pt-0"
        >
          <h2 id="reflection-progress-heading" className="sr-only">
            Tiến độ nhật ký và đánh giá tuần
          </h2>

          <div
            className={cn(
              "overflow-hidden rounded-card border border-app-line bg-app-bg-subtle",
              hasReflections ? "h-[180px] sm:h-[200px]" : "h-[200px] sm:h-[300px]",
            )}
          >
            <img
              src="/reflection_journal.png"
              alt="Sổ tay ghi chép hằng ngày"
              className="h-full w-full object-cover dark:brightness-[0.86]"
              loading="lazy"
            />
          </div>

          {hasReflections && activeWeekInfo ? (
            <div className="space-y-3 rounded-card border border-app-line bg-app-surface p-5">
              <h3 className="font-serif text-[20px] font-bold text-app-ink">Đánh giá tuần {activeWeekInfo.weekNumber}</h3>
              <p className="text-[14px] leading-relaxed text-app-ink-muted">
                {activeWeekInfo.reviewState === "reviewed"
                  ? `Bạn đã hoàn tất đánh giá tuần ${activeWeekInfo.weekNumber}. Có ${activeWeekInfo.entriesInRange} ghi chép trong tuần để xem lại bất cứ lúc nào.`
                  : activeWeekInfo.reviewState === "due-today"
                    ? `Hôm nay là ngày đánh giá tuần (${activeWeekInfo.reviewDayLabel}${activeWeekInfo.reviewDateShort ? ` ${activeWeekInfo.reviewDateShort}` : ""}). Bạn đã có ${activeWeekInfo.entriesInRange} ghi chép để nhìn lại.`
                    : `Mở vào ${activeWeekInfo.reviewDayLabel}${activeWeekInfo.reviewDateShort ? ` ${activeWeekInfo.reviewDateShort}` : ""}. Bạn đã có ${activeWeekInfo.entriesInRange} ghi chép để nhìn lại.`}
              </p>
              <Button
                type="button"
                variant="outline"
                className="min-h-10 w-full bg-app-surface"
                onClick={() => navigate("/12-week-system?tab=week")}
              >
                {activeWeekInfo.reviewState === "reviewed"
                  ? "Xem lại"
                  : activeWeekInfo.reviewState === "due-today"
                    ? "Đánh giá hôm nay"
                    : "Đánh giá sớm"}
              </Button>
            </div>
          ) : null}

          {hasReflections ? (
            <div className="divide-y divide-app-line rounded-card border border-app-line bg-app-surface px-5 py-1">
              <div className="flex items-center justify-between py-3.5 text-[14px]">
                <span className="text-app-ink-muted">Ghi chép tháng này</span>
                <span className="font-semibold text-app-ink tabular-nums">{monthlyCount}</span>
              </div>
              <div className="flex items-center justify-between py-3.5 text-[14px]">
                <span className="text-app-ink-muted">Chuỗi viết</span>
                <span className="font-semibold text-app-ink tabular-nums">{journalStreak} ngày</span>
              </div>
              <div className="flex items-center justify-between py-3.5 text-[14px]">
                <span className="text-app-ink-muted">Đánh giá tuần đã làm</span>
                <span className="font-semibold text-app-ink tabular-nums">{weeklyReviewCount}</span>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function ReflectionJournalSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-12 pt-5 sm:px-6 lg:px-8 lg:pt-8"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Đang tải nhật ký...</span>
      <Skeleton className="h-14 w-64 rounded-card bg-app-line/60" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton key={index} className="h-24 rounded-card bg-app-line/45" />
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="h-44 rounded-card bg-app-line/45" />
          <Skeleton className="h-32 rounded-card bg-app-line/40" />
          <Skeleton className="h-32 rounded-card bg-app-line/40" />
        </div>
      </div>
    </div>
  );
}

function ReflectionListSkeleton() {
  return (
    <section className="min-w-0 space-y-4" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Đang tải ghi chép...</span>
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} className="h-28 rounded-card bg-app-line/50" />
      ))}
    </section>
  );
}
