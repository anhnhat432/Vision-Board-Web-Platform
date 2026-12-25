import { AlertTriangle, ChevronDown, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Input } from "@/app/components/ui/input";
import { Textarea } from "@/app/components/ui/textarea";
import { cn } from "@/app/components/ui/utils";
import { soundService } from "@/app/services/soundService";
import type { AdaptiveTemplateSupport, TwelveWeekTemplateDefinition } from "@/app/utils/twelve-week-premium";
import type { IndicatorPreviewGroup } from "../helpers";
import type { LeadIndicatorDraft, TwelveWeekSetupDraft } from "../types";

const COMMITMENT_FIELDS = [
  { key: "want", label: "Tôi thực sự muốn điều này vì..." },
  { key: "cost", label: "Tôi sẵn sàng trả giá gì..." },
  { key: "means", label: "Tôi sẽ làm thế nào (cụ thể)..." },
  { key: "tradeoff", label: "Tôi sẽ phải bỏ qua/giảm điều gì..." },
  { key: "reward", label: "Tôi sẽ tự thưởng gì khi giữ được..." },
] as const;

function normalizeCommitmentChange(
  current: LeadIndicatorDraft["commitment"],
  key: (typeof COMMITMENT_FIELDS)[number]["key"],
  value: string,
): LeadIndicatorDraft["commitment"] {
  const next = {
    want: current?.want ?? "",
    cost: current?.cost ?? "",
    means: current?.means ?? "",
    tradeoff: current?.tradeoff ?? "",
    reward: current?.reward ?? "",
    [key]: value,
  };

  const hasAnyAnswer = COMMITMENT_FIELDS.some((field) => next[field.key].trim().length > 0);
  return hasAnyAnswer ? { ...next, filledAt: new Date().toISOString() } : undefined;
}

interface LeadIndicatorsStepProps {
  draft: TwelveWeekSetupDraft;
  showValidationErrors: boolean;
  coreCount?: number;
  optionalCount?: number;
  setupGuideSupport?: AdaptiveTemplateSupport | null;
  setupGuideTemplate?: TwelveWeekTemplateDefinition | null;
  selectedTemplate?: TwelveWeekTemplateDefinition | null;
  weekOneTaskPreview?: string[];
  weekOneTaskWarning?: string | null;
  weekOneTaskGroups?: IndicatorPreviewGroup[];
  onAddIndicator: () => void;
  onRemoveIndicator: (index: number) => void;
  onIndicatorChange: <K extends keyof LeadIndicatorDraft>(index: number, key: K, value: LeadIndicatorDraft[K]) => void;
  onPreferredDayToggle?: (dayIndex: number) => void;
}

const TACTIC_SUGGESTIONS: Record<string, string[]> = {
  "Skill Learning": [
    "Học khóa chuyên môn 30 phút",
    "Thực hành bài tập thực tế",
    "Đọc tài liệu chuyên ngành",
    "Ghi chú lại điều vừa học",
  ],
  "Habit Building": [
    "Thiền tĩnh tâm 10 phút",
    "Viết nhật ký mỗi tối",
    "Uống đủ 2 lít nước",
    "Dọn góc làm việc 10 phút",
  ],
  "Fitness / Health": [
    "Chạy bộ 30 phút",
    "Tập vận động tại nhà",
    "Ăn đủ 2 bữa có rau xanh",
    "Ngủ trước 23 giờ",
  ],
  "Exam / Study": [
    "Giải 1 đề thi thử",
    "Học 20 từ vựng mới",
    "Ôn tập lại kiến thức cũ",
    "Đọc 1 chương giáo trình",
  ],
  "Career / Job Search": [
    "Cập nhật hồ sơ và bài mẫu",
    "Nộp đơn ứng tuyển",
    "Luyện phỏng vấn",
    "Gặp một người trong nghề",
  ],
  "Finance / Saving": [
    "Ghi chép chi tiêu trong ngày",
    "Xem lại ngân sách tuần",
    "Chuyển khoản tiết kiệm",
    "Đọc 15 phút sách tài chính",
  ],
  "Project Completion": [
    "Hoàn thiện một phần sản phẩm",
    "Viết tài liệu và ghi chú",
    "Kiểm thử và sửa lỗi 30 phút",
    "Xin góp ý từ người dùng thử",
  ],
  "Personal Growth": [
    "Đọc sách 20 trang",
    "Nghe 1 tập nội dung chuyên sâu",
    "Sắp xếp lịch ngày mai",
    "Luyện ngoại ngữ 15 phút",
  ],
  Other: ["Thực hiện việc cam kết chính", "Tập trung 45 phút không gián đoạn", "Rà soát tiến độ cuối ngày"],
};

const QUICK_UNITS = ["buổi", "lần", "giờ", "trang", "đơn", "phút"];

export function LeadIndicatorsStepLab({
  draft,
  showValidationErrors,
  weekOneTaskWarning,
  onAddIndicator,
  onRemoveIndicator,
  onIndicatorChange,
}: LeadIndicatorsStepProps) {
  const canAddIndicator = draft.leadIndicators.length < 4;
  const showNameError = (indicator: LeadIndicatorDraft) => showValidationErrors && !indicator.name.trim();
  const currentSuggestions = TACTIC_SUGGESTIONS[draft.goalType] ?? TACTIC_SUGGESTIONS.Other;

  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});

  const handleApplySuggestion = (suggestion: string) => {
    soundService.click();
    const emptyIndex = draft.leadIndicators.findIndex((ind) => !ind.name.trim());
    if (emptyIndex >= 0) {
      onIndicatorChange(emptyIndex, "name", suggestion);
      return;
    }
    if (draft.leadIndicators.length > 0) {
      onIndicatorChange(draft.leadIndicators.length - 1, "name", suggestion);
    }
  };

  return (
    <div className="space-y-5">
      {/* Grouped tactic rows card matching mockup 25 */}
      <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
        {draft.leadIndicators.map((indicator, index) => {
          const isDetailsOpen = Boolean(expandedDetails[indicator.id]);
          const parsedTarget = Number.parseInt(indicator.target.trim(), 10);
          const numericTarget = Number.isNaN(parsedTarget) ? 1 : parsedTarget;

          return (
            <article
              key={indicator.id}
              className="space-y-3 p-4 sm:p-5"
              aria-labelledby={`tactic-card-title-${index}`}
            >
              <span id={`tactic-card-title-${index}`} className="sr-only">
                Việc lặp lại số {index + 1}
              </span>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Name input + unit hint */}
                <div className="min-w-0 flex-1 space-y-1">
                  <Input
                    id={`tactic-name-${index}`}
                    aria-label="Tên việc"
                    aria-invalid={showNameError(indicator) ? true : undefined}
                    aria-describedby={showNameError(indicator) ? `tactic-name-error-${index}` : undefined}
                    value={indicator.name}
                    onChange={(event) => onIndicatorChange(index, "name", event.target.value)}
                    placeholder={`Việc lặp lại số ${index + 1} (ví dụ: Viết 45 phút)`}
                    className="h-10 border-transparent bg-transparent px-0 text-[15px] font-semibold text-app-ink shadow-none focus-visible:border-app-accent focus-visible:bg-app-surface focus-visible:px-3"
                  />
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-app-ink-muted">
                    <span>
                      {(indicator.unit.trim() || "buổi").toLowerCase().includes("tuần")
                        ? indicator.unit.trim()
                        : `${indicator.unit.trim() || "buổi"} mỗi tuần`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      aria-label="Cài đặt nâng cao"
                      aria-expanded={isDetailsOpen}
                      onClick={() => {
                        soundService.click();
                        setExpandedDetails((prev) => ({
                          ...prev,
                          [indicator.id]: !prev[indicator.id],
                        }));
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-app-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 rounded"
                    >
                      <span>{isDetailsOpen ? "Ẩn chi tiết" : "Đơn vị & cam kết"}</span>
                      <ChevronDown
                        className={cn("size-3.5 transition-transform", isDetailsOpen && "rotate-180")}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  {showNameError(indicator) ? (
                    <p
                      id={`tactic-name-error-${index}`}
                      role="alert"
                      className="text-[12px] font-medium text-app-status-error"
                    >
                      Vui lòng nhập tên hành động.
                    </p>
                  ) : null}
                </div>

                {/* Stepper + Delete */}
                <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundService.click();
                        onIndicatorChange(index, "target", String(Math.max(1, numericTarget - 1)));
                      }}
                      aria-label="Giảm tần suất"
                      className="flex size-10 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    >
                      <Minus className="size-4" aria-hidden="true" />
                    </button>
                    <Input
                      id={`tactic-target-${index}`}
                      aria-label={`Tần suất mỗi tuần của việc ${index + 1}`}
                      value={indicator.target}
                      onChange={(event) => onIndicatorChange(index, "target", event.target.value)}
                      className="h-10 w-11 border-transparent bg-transparent p-0 text-center text-[16px] font-bold text-app-ink shadow-none focus-visible:border-app-accent"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        soundService.click();
                        onIndicatorChange(index, "target", String(Math.min(21, numericTarget + 1)));
                      }}
                      aria-label="Tăng tần suất"
                      className="flex size-10 items-center justify-center rounded-[var(--app-radius-control)] border border-app-line bg-app-surface text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  {draft.leadIndicators.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundService.click();
                        onRemoveIndicator(index);
                      }}
                      aria-label={`Xóa việc ${index + 1}`}
                      className="flex size-10 items-center justify-center rounded-[var(--app-radius-control)] text-app-ink-muted transition-colors hover:bg-app-status-error/10 hover:text-app-status-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-status-error/40"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Expanded unit + commitment fields */}
              {isDetailsOpen ? (
                <div className="space-y-4 border-t border-app-line pt-4">
                  <div className="space-y-2">
                    <label htmlFor={`tactic-unit-${index}`} className="block text-[13px] font-semibold text-app-ink">
                      Đơn vị đo
                    </label>
                    <Input
                      id={`tactic-unit-${index}`}
                      value={indicator.unit}
                      onChange={(event) => onIndicatorChange(index, "unit", event.target.value)}
                      placeholder="buổi, lần, trang..."
                      className="min-h-10 rounded-[var(--app-radius-control)] text-[14px]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_UNITS.map((unitOption) => {
                        const active = indicator.unit === unitOption;
                        return (
                          <button
                            key={unitOption}
                            type="button"
                            onClick={() => {
                              soundService.click();
                              onIndicatorChange(index, "unit", unitOption);
                            }}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                              active
                                ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                                : "border-app-line bg-app-bg-subtle text-app-ink-soft hover:border-app-accent/40",
                            )}
                          >
                            {unitOption}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-[13px] font-semibold text-app-ink">Cam kết với chính mình (tùy chọn)</p>
                    {COMMITMENT_FIELDS.map((field) => (
                      <div key={field.key} className="space-y-1">
                        <label
                          htmlFor={`tactic-commitment-${field.key}-${index}`}
                          className="block text-[12px] font-medium text-app-ink-soft"
                        >
                          {field.label}
                        </label>
                        <Textarea
                          id={`tactic-commitment-${field.key}-${index}`}
                          rows={2}
                          value={indicator.commitment?.[field.key] ?? ""}
                          onChange={(event) =>
                            onIndicatorChange(
                              index,
                              "commitment",
                              normalizeCommitmentChange(indicator.commitment, field.key, event.target.value),
                            )
                          }
                          className="min-h-[56px] rounded-[var(--app-radius-control)] text-[13px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      {/* Add another action button */}
      <div>
        <button
          type="button"
          aria-label="Thêm việc của riêng bạn"
          onClick={() => {
            soundService.success();
            onAddIndicator();
          }}
          disabled={!canAddIndicator}
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--app-radius-control)] border border-app-line bg-app-surface px-4 py-2 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Thêm việc khác</span>
        </button>
      </div>

      {/* Quick suggestions */}
      <div className="space-y-2.5">
        <p className="text-[14px] font-semibold text-app-ink">Gợi ý nhanh</p>
        <div className="flex flex-wrap gap-2">
          {currentSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => handleApplySuggestion(suggestion)}
              className="min-h-10 rounded-full border border-app-line bg-app-surface px-3.5 py-1.5 text-[13px] font-medium text-app-ink-soft transition-colors hover:border-app-accent/40 hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      {/* Weekly load warning */}
      {weekOneTaskWarning ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-card border border-app-status-warning/30 bg-app-status-warning/10 p-3.5 text-[13px] text-app-ink-soft"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-app-status-warning" aria-hidden="true" />
          <p className="leading-relaxed">{weekOneTaskWarning}</p>
        </div>
      ) : null}
    </div>
  );
}
