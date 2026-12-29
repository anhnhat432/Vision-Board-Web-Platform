import { Coffee, Focus, Inbox, Pencil } from "lucide-react";
import { useMemo, useState } from "react";
import type { TimeBlock, TimeBlockDayOfWeek, TimeBlockType } from "@/app/utils/storage-types";
import { getDefaultTimeBlocks, TIME_BLOCK_DAYS, validateTimeBlocks } from "@/features/plan12week/logic/timeBlocks";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

interface WeeklyTimeBlocksPanelProps {
  value?: TimeBlock[];
  onChange: (next: TimeBlock[]) => void;
  disabled?: boolean;
}

interface TimeBlockDraft {
  id: string;
  isNew: boolean;
  type: TimeBlockType;
  dayOfWeek: TimeBlockDayOfWeek;
  startTime: string;
  durationMinutes: string;
  note: string;
}

const TYPE_META: Record<
  TimeBlockType,
  { label: string; description: string; defaultDuration: number; defaultStart: string; icon: typeof Focus }
> = {
  strategic: {
    label: "Khung chiến lược",
    description: "3 giờ làm sâu cho việc cốt lõi",
    defaultDuration: 180,
    defaultStart: "09:00",
    icon: Focus,
  },
  buffer: {
    label: "Khung dự phòng",
    description: "30 đến 60 phút cho email, việc vặt",
    defaultDuration: 45,
    defaultStart: "14:00",
    icon: Inbox,
  },
  breakout: {
    label: "Khung đột phá",
    description: "3 giờ nghỉ ngơi chủ động",
    defaultDuration: 180,
    defaultStart: "15:00",
    icon: Coffee,
  },
};

const DAY_LABELS: Record<TimeBlockDayOfWeek, string> = {
  Monday: "Thứ Hai",
  Tuesday: "Thứ Ba",
  Wednesday: "Thứ Tư",
  Thursday: "Thứ Năm",
  Friday: "Thứ Sáu",
  Saturday: "Thứ Bảy",
  Sunday: "Chủ nhật",
};

const DAY_SHORT: Record<TimeBlockDayOfWeek, string> = {
  Monday: "T2",
  Tuesday: "T3",
  Wednesday: "T4",
  Thursday: "T5",
  Friday: "T6",
  Saturday: "T7",
  Sunday: "CN",
};

function createDraftFromBlock(block: TimeBlock): TimeBlockDraft {
  return {
    id: block.id,
    isNew: false,
    type: block.type,
    dayOfWeek: block.dayOfWeek,
    startTime: block.startTime,
    durationMinutes: String(block.durationMinutes),
    note: block.note ?? "",
  };
}

function createNewDraftForType(type: TimeBlockType): TimeBlockDraft {
  const meta = TYPE_META[type];
  return {
    id: `tb_${type}_${Date.now()}`,
    isNew: true,
    type,
    dayOfWeek: type === "breakout" ? "Saturday" : "Monday",
    startTime: meta.defaultStart,
    durationMinutes: String(meta.defaultDuration),
    note: "",
  };
}

function createBlock(draft: TimeBlockDraft): TimeBlock {
  return {
    id: draft.id,
    type: draft.type,
    dayOfWeek: draft.dayOfWeek,
    startTime: draft.startTime,
    durationMinutes: Number.parseInt(draft.durationMinutes, 10),
    note: draft.note.trim() || undefined,
  };
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `${hours}g ${remaining}p` : `${hours} giờ`;
}

function sortBlocks(blocks: readonly TimeBlock[]): TimeBlock[] {
  return [...blocks].sort((left, right) => {
    const dayDelta = TIME_BLOCK_DAYS.indexOf(left.dayOfWeek) - TIME_BLOCK_DAYS.indexOf(right.dayOfWeek);
    if (dayDelta !== 0) return dayDelta;
    return left.startTime.localeCompare(right.startTime);
  });
}

export function WeeklyTimeBlocksPanel({ value = [], onChange, disabled = false }: WeeklyTimeBlocksPanelProps) {
  const [editingDraft, setEditingDraft] = useState<TimeBlockDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sortedBlocks = useMemo(() => sortBlocks(value), [value]);

  const handleUseDefaults = () => {
    setError(null);
    onChange(getDefaultTimeBlocks());
  };

  const handleSaveDraft = () => {
    if (!editingDraft) return;
    const nextBlock = createBlock(editingDraft);
    const nextBlocks = editingDraft.isNew
      ? [...sortedBlocks, nextBlock]
      : sortedBlocks.map((block) => (block.id === nextBlock.id ? nextBlock : block));
    const validation = validateTimeBlocks(nextBlocks);
    if (!validation.isValid) {
      setError(validation.errors[0] ?? "Khung giờ chưa hợp lệ.");
      return;
    }
    setError(null);
    setEditingDraft(null);
    onChange(nextBlocks);
  };

  return (
    <section aria-labelledby="weekly-time-blocks-heading" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="weekly-time-blocks-heading" className="font-serif text-[20px] font-bold text-app-ink">
          Khung giờ trong tuần
        </h3>
        <button
          type="button"
          onClick={handleUseDefaults}
          disabled={disabled}
          className="text-[14px] font-semibold text-app-accent transition-colors hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
        >
          Dùng gợi ý mặc định
        </button>
      </div>

      <div className="divide-y divide-app-line rounded-card border border-app-line bg-app-surface">
        {(["strategic", "buffer", "breakout"] as const).map((type) => {
          const meta = TYPE_META[type];
          const Icon = meta.icon;
          const matchingBlocks = sortedBlocks.filter((block) => block.type === type);

          return (
            <div key={type} className="space-y-2.5 px-4 py-4 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <Icon className="size-5 shrink-0 text-app-ink-muted" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-app-ink">{meta.label}</p>
                    <p className="mt-0.5 text-[13px] text-app-ink-muted">{meta.description}</p>
                  </div>
                </div>

                {matchingBlocks.length === 0 ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setError(null);
                      setEditingDraft(createNewDraftForType(type));
                    }}
                    className="min-h-10 shrink-0 rounded px-2 text-[14px] font-semibold text-app-accent transition-colors hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  >
                    Chọn giờ
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setError(null);
                      setEditingDraft(createNewDraftForType(type));
                    }}
                    className="min-h-10 shrink-0 rounded px-2 text-[13px] font-semibold text-app-accent transition-colors hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                  >
                    Thêm khung
                  </button>
                )}
              </div>

              {matchingBlocks.length > 0 ? (
                <div className="flex flex-wrap gap-2 pl-8">
                  {matchingBlocks.map((block) => (
                    <div
                      key={block.id}
                      data-testid="weekly-time-block-chip"
                      className="inline-flex items-center gap-2 rounded-control border border-app-line bg-app-bg-subtle px-3 py-1.5 text-[13px] text-app-ink"
                    >
                      <span className="font-semibold">
                        {DAY_SHORT[block.dayOfWeek]} {block.startTime}
                      </span>
                      <span className="text-app-ink-muted">· {formatDuration(block.durationMinutes)}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-11 px-2 text-[12px] font-semibold text-app-accent hover:bg-app-accent-soft sm:min-h-8"
                        disabled={disabled}
                        onClick={() => {
                          setError(null);
                          setEditingDraft(createDraftFromBlock(block));
                        }}
                      >
                        <Pencil className="mr-1 size-3" aria-hidden="true" />
                        Sửa khung
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <Dialog open={Boolean(editingDraft)} onOpenChange={(open) => !open && setEditingDraft(null)}>
        <DialogContent className="rounded-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-[20px] font-bold text-app-ink">
              {editingDraft?.isNew ? "Chọn khung giờ" : "Sửa khung thời gian"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[14px] text-app-ink-muted">
              Chỉnh ngày, giờ bắt đầu và thời lượng. Lịch này lưu trên thiết bị và tránh trùng khung giờ trong ngày.
            </DialogDescription>
          </DialogHeader>

          {editingDraft ? (
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="time-block-day" className="text-[14px] font-semibold text-app-ink">
                  Ngày trong tuần
                </Label>
                <Select
                  value={editingDraft.dayOfWeek}
                  onValueChange={(day) =>
                    setEditingDraft((draft) => (draft ? { ...draft, dayOfWeek: day as TimeBlockDayOfWeek } : draft))
                  }
                >
                  <SelectTrigger id="time-block-day" className="min-h-11 rounded-control border-app-line">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_BLOCK_DAYS.map((day) => (
                      <SelectItem key={day} value={day}>
                        {DAY_LABELS[day]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="time-block-start" className="text-[14px] font-semibold text-app-ink">
                    Giờ bắt đầu
                  </Label>
                  <Input
                    id="time-block-start"
                    type="time"
                    value={editingDraft.startTime}
                    onChange={(event) =>
                      setEditingDraft((draft) => (draft ? { ...draft, startTime: event.target.value } : draft))
                    }
                    className="min-h-11 rounded-control border-app-line"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time-block-duration" className="text-[14px] font-semibold text-app-ink">
                    Thời lượng (phút)
                  </Label>
                  <Input
                    id="time-block-duration"
                    type="number"
                    min={15}
                    max={300}
                    step={15}
                    value={editingDraft.durationMinutes}
                    onChange={(event) =>
                      setEditingDraft((draft) => (draft ? { ...draft, durationMinutes: event.target.value } : draft))
                    }
                    className="min-h-11 rounded-control border-app-line"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="time-block-note" className="text-[14px] font-semibold text-app-ink">
                  Ghi chú
                </Label>
                <Input
                  id="time-block-note"
                  value={editingDraft.note}
                  onChange={(event) =>
                    setEditingDraft((draft) => (draft ? { ...draft, note: event.target.value } : draft))
                  }
                  className="min-h-11 rounded-control border-app-line"
                  placeholder="Thêm việc ưu tiên trong khung giờ này..."
                />
              </div>

              {error ? (
                <p role="alert" className="text-[13px] font-semibold text-app-status-error">
                  {error}
                </p>
              ) : null}

              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setEditingDraft(null)}>
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveDraft}
                  className="bg-app-accent text-[var(--app-ink-on-accent)] hover:bg-app-accent-hover"
                >
                  Lưu khung
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
