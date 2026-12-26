import { Check, ChevronDown, Pin } from "lucide-react";
import { useState } from "react";
import { Input } from "@/app/components/ui/input";
import { cn } from "@/app/components/ui/utils";
import { soundService } from "@/app/services/soundService";
import { formatDateInputValue } from "@/app/utils/storage";
import { formatDisplayDate } from "@/app/utils/storage-date-utils";
import type { AdaptiveTemplateSupport, TwelveWeekTemplateDefinition } from "@/app/utils/twelve-week-premium";
import { REVIEW_DAYS } from "../constants";
import { buildLeadIndicatorSchedules, getStartDateValidation } from "../helpers";
import type { TwelveWeekSetupDraft } from "../types";

interface ScheduleStepProps {
  draft: TwelveWeekSetupDraft;
  cycleStartDate: string;
  cycleEndDate: string;
  setupGuideSupport: AdaptiveTemplateSupport | null;
  setupGuideTemplate: TwelveWeekTemplateDefinition | null;
  hasPreviewTasks: boolean;
  weekOneTaskPreview: string[];
  weekOneTaskWarning: string | null;
  todayDateKey?: string;
  onChange: <K extends keyof TwelveWeekSetupDraft>(key: K, value: TwelveWeekSetupDraft[K]) => void;
}

const REVIEW_DAY_SHORT_LABEL: Record<string, string> = {
  Monday: "Thứ Hai",
  Tuesday: "Thứ Ba",
  Wednesday: "Thứ Tư",
  Thursday: "Thứ Năm",
  Friday: "Thứ Sáu",
  Saturday: "Thứ Bảy",
  Sunday: "Chủ nhật",
};

const LOAD_HINTS: Record<TwelveWeekSetupDraft["tacticLoadPreference"], string> = {
  lighter: "Tối giản, phù hợp khi ít thời gian hoặc mới bắt đầu.",
  balanced: "Cân bằng, phù hợp để giữ nhịp bền bỉ mỗi tuần.",
  push: "Tăng tốc, dành cho giai đoạn bạn có nhiều thời gian hơn.",
};

const WEEK_DAYS = [
  { index: 0, key: "Monday", label: "T2", fullName: "Thứ Hai" },
  { index: 1, key: "Tuesday", label: "T3", fullName: "Thứ Ba" },
  { index: 2, key: "Wednesday", label: "T4", fullName: "Thứ Tư" },
  { index: 3, key: "Thursday", label: "T5", fullName: "Thứ Năm" },
  { index: 4, key: "Friday", label: "T6", fullName: "Thứ Sáu" },
  { index: 5, key: "Saturday", label: "T7", fullName: "Thứ Bảy" },
  { index: 6, key: "Sunday", label: "CN", fullName: "Chủ nhật" },
] as const;

const formatShortDateLabel = (dateStr: string) => {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" });
};

export function ScheduleStepLab({
  draft,
  cycleEndDate,
  setupGuideSupport,
  todayDateKey,
  onChange,
}: ScheduleStepProps) {
  const localTodayDateKey = todayDateKey ?? formatDateInputValue(new Date());

  const today = new Date(`${localTodayDateKey}T00:00:00`);
  const dayOfWeek = today.getDay();
  const daysUntilNextMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  const nextMonday = new Date(today.setDate(today.getDate() + daysUntilNextMonday));
  const nextMondayKey = formatDateInputValue(nextMonday);

  const [isCustomDate, setIsCustomDate] = useState(
    draft.startDate !== localTodayDateKey && draft.startDate !== nextMondayKey,
  );
  const [showOtherReviewDays, setShowOtherReviewDays] = useState(
    draft.reviewDay !== "Saturday" && draft.reviewDay !== "Sunday",
  );
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  const referenceDate = new Date(`${localTodayDateKey}T00:00:00`);
  const startDateValidation = getStartDateValidation(
    draft.startDate,
    Number.isNaN(referenceDate.getTime()) ? new Date() : referenceDate,
  );
  const startDateDescription = [
    "cycle-start-date-helper",
    startDateValidation.error ? "cycle-start-date-error" : null,
    startDateValidation.warning ? "cycle-start-date-warning" : null,
  ]
    .filter(Boolean)
    .join(" ");

  const scheduledIndicators = buildLeadIndicatorSchedules(
    draft.leadIndicators.filter((ind) => ind.name.trim().length > 0),
    {
      tacticLoadPreference: draft.tacticLoadPreference,
      preferredDays: draft.preferredDays,
    },
  );

  const handleDayClick = (dayIndex: number) => {
    soundService.click();
    const isActive = draft.preferredDays.includes(dayIndex);
    const nextPreferredDays = isActive
      ? draft.preferredDays.filter((d) => d !== dayIndex)
      : [...draft.preferredDays, dayIndex];
    onChange("preferredDays", nextPreferredDays);
  };

  const pillClass = (active: boolean) =>
    cn(
      "min-h-10 rounded-full border px-4 py-2 text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
      active
        ? "border-app-ink bg-app-ink text-app-surface"
        : "border-app-line bg-app-surface text-app-ink hover:border-app-accent/40",
    );

  return (
    <div className="space-y-6">
      {/* Weekly schedule card: pin priority days via column header T2..CN, display-only cells below */}
      <section
        aria-labelledby="week-preview-title"
        className="space-y-3 rounded-card border border-app-line bg-app-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="week-preview-title" className="text-[14px] font-semibold text-app-ink">
            Chọn ngày bạn muốn ưu tiên
          </h3>
          <span className="text-[12px] text-app-ink-muted">Chạm vào T2–CN để ghim ngày</span>
        </div>

        {/* Desktop matrix: label col + 7 column-header pin buttons + display-only scheduled cells */}
        <div className="hidden sm:block">
          <div className="grid grid-cols-[minmax(140px,1fr)_repeat(7,44px)] items-center gap-2 pb-3">
            <div />
            {WEEK_DAYS.map((day) => {
              const pinned = draft.preferredDays.includes(day.index);
              return (
                <button
                  key={day.key}
                  type="button"
                  aria-pressed={pinned}
                  aria-label={`Ghim ${day.fullName}`}
                  onClick={() => handleDayClick(day.index)}
                  className={cn(
                    "flex h-11 w-11 flex-col items-center justify-center rounded-[var(--app-radius-control)] border text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                    pinned
                      ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                      : "border-app-line bg-app-bg-subtle text-app-ink-soft hover:border-app-accent/40 hover:text-app-ink",
                  )}
                >
                  <span>{day.label}</span>
                  {pinned ? <Pin className="size-2.5" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {scheduledIndicators.length > 0 ? (
              scheduledIndicators.map((indicator) => (
                <div
                  key={indicator.id}
                  className="grid grid-cols-[minmax(140px,1fr)_repeat(7,44px)] items-center gap-2"
                >
                  <p className="break-words pr-2 text-[14px] font-semibold leading-snug text-app-ink">
                    {indicator.name}
                  </p>
                  {WEEK_DAYS.map((day) => {
                    const scheduled = indicator.schedule.includes(day.index);
                    return (
                      <div
                        key={`${indicator.id}-${day.key}`}
                        title={`${indicator.name} vào ${day.fullName}: ${scheduled ? "có lịch" : "nghỉ"}`}
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-[var(--app-radius-control)] border",
                          scheduled
                            ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                            : "border-app-line bg-app-bg-subtle text-transparent",
                        )}
                      >
                        <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
                        <span className="sr-only">
                          {indicator.name} vào {day.fullName}: {scheduled ? "có lịch" : "nghỉ"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))
            ) : (
              <p className="py-4 text-center text-[14px] text-app-ink-muted">
                Thêm hành động ở bước trước để xếp lịch tuần.
              </p>
            )}
          </div>
        </div>

        {/* Mobile matrix: clickable T2..CN pin header row + display-only cells per tactic */}
        <div className="space-y-4 sm:hidden">
          <div className="grid grid-cols-7 gap-1.5">
            {WEEK_DAYS.map((day) => {
              const pinned = draft.preferredDays.includes(day.index);
              return (
                <button
                  key={`mpin-${day.key}`}
                  type="button"
                  aria-pressed={pinned}
                  aria-label={`Ghim ${day.fullName}`}
                  onClick={() => handleDayClick(day.index)}
                  className={cn(
                    "flex min-h-11 flex-col items-center justify-center rounded-[10px] border text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                    pinned
                      ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                      : "border-app-line bg-app-bg-subtle text-app-ink-soft hover:border-app-accent/40",
                  )}
                >
                  <span>{day.label}</span>
                  {pinned ? <Pin className="mt-0.5 size-2.5" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          {scheduledIndicators.length > 0 ? (
            scheduledIndicators.map((indicator) => (
              <div key={`mrow-${indicator.id}`} className="space-y-2">
                <p className="break-words text-[14px] font-semibold leading-snug text-app-ink">{indicator.name}</p>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEK_DAYS.map((day) => {
                    const scheduled = indicator.schedule.includes(day.index);
                    return (
                      <div
                        key={`mcell-${indicator.id}-${day.key}`}
                        title={`${indicator.name} vào ${day.fullName}: ${scheduled ? "có lịch" : "nghỉ"}`}
                        className={cn(
                          "flex aspect-square min-h-[36px] w-full items-center justify-center rounded-[10px] border",
                          scheduled
                            ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                            : "border-app-line bg-app-bg-subtle text-transparent",
                        )}
                      >
                        <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
                        <span className="sr-only">
                          {indicator.name} vào {day.fullName}: {scheduled ? "có lịch" : "nghỉ"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <p className="py-3 text-center text-[14px] text-app-ink-muted">
              Thêm hành động ở bước trước để xếp lịch tuần.
            </p>
          )}
        </div>

        {setupGuideSupport?.week1CadenceHint ? (
          <p className="border-t border-app-line pt-3 text-[13px] leading-relaxed text-app-ink-muted">
            {setupGuideSupport.week1CadenceHint}
          </p>
        ) : null}
      </section>

      {/* Bắt đầu khi nào? */}
      <fieldset className="space-y-2.5">
        <legend className="text-[14px] font-semibold text-app-ink">Bắt đầu khi nào?</legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!isCustomDate && draft.startDate === nextMondayKey}
            onClick={() => {
              soundService.click();
              setIsCustomDate(false);
              onChange("startDate", nextMondayKey);
            }}
            className={pillClass(!isCustomDate && draft.startDate === nextMondayKey)}
          >
            Thứ Hai tới, {formatShortDateLabel(nextMondayKey)}
          </button>

          <button
            type="button"
            aria-pressed={!isCustomDate && draft.startDate === localTodayDateKey}
            onClick={() => {
              soundService.click();
              setIsCustomDate(false);
              onChange("startDate", localTodayDateKey);
            }}
            className={pillClass(!isCustomDate && draft.startDate === localTodayDateKey)}
          >
            Hôm nay
          </button>

          <button
            type="button"
            aria-pressed={isCustomDate}
            onClick={() => {
              soundService.click();
              setIsCustomDate(true);
            }}
            className={pillClass(isCustomDate)}
          >
            Ngày khác
          </button>
        </div>

        {isCustomDate ? (
          <div className="max-w-[260px] pt-1">
            <Input
              id="cycle-start-date"
              type="date"
              value={draft.startDate}
              min={localTodayDateKey}
              aria-invalid={Boolean(startDateValidation.error)}
              aria-describedby={startDateDescription}
              className="min-h-11 rounded-[var(--app-radius-control)] border-app-line bg-app-surface"
              onChange={(event) => onChange("startDate", event.target.value)}
            />
            <p id="cycle-start-date-helper" className="mt-1 text-[12px] text-app-ink-muted">
              {draft.startDate ? `Đã chọn: ${formatDisplayDate(draft.startDate)}` : "Chọn ngày bắt đầu chu kỳ."}
            </p>
            {startDateValidation.error ? (
              <p id="cycle-start-date-error" role="alert" className="mt-1 text-[12px] font-medium text-app-status-error">
                {startDateValidation.error}
              </p>
            ) : null}
            {startDateValidation.warning ? (
              <p id="cycle-start-date-warning" role="status" className="mt-1 text-[12px] font-medium text-app-status-warning">
                {startDateValidation.warning}
              </p>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      {/* Ngày nhìn lại mỗi tuần */}
      <fieldset className="space-y-2.5">
        <legend className="text-[14px] font-semibold text-app-ink">Ngày nhìn lại mỗi tuần</legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={draft.reviewDay === "Saturday"}
            onClick={() => {
              soundService.click();
              setShowOtherReviewDays(false);
              onChange("reviewDay", "Saturday");
            }}
            className={pillClass(draft.reviewDay === "Saturday")}
          >
            Thứ Bảy
          </button>

          <button
            type="button"
            aria-pressed={draft.reviewDay === "Sunday"}
            onClick={() => {
              soundService.click();
              setShowOtherReviewDays(false);
              onChange("reviewDay", "Sunday");
            }}
            className={pillClass(draft.reviewDay === "Sunday")}
          >
            Chủ nhật
          </button>

          <button
            type="button"
            aria-expanded={showOtherReviewDays}
            onClick={() => {
              soundService.click();
              setShowOtherReviewDays((open) => !open);
            }}
            className={pillClass(showOtherReviewDays || (draft.reviewDay !== "Saturday" && draft.reviewDay !== "Sunday"))}
          >
            Ngày khác
          </button>
        </div>

        {showOtherReviewDays ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {REVIEW_DAYS.map((day) => {
              const active = draft.reviewDay === day.value;
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    soundService.click();
                    onChange("reviewDay", day.value);
                  }}
                  className={cn(
                    "min-h-10 rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                    active
                      ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                      : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/40",
                  )}
                >
                  {REVIEW_DAY_SHORT_LABEL[day.value] ?? day.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <p className="text-[13px] text-app-ink-muted">
          Kế hoạch kết thúc ngày {formatDisplayDate(cycleEndDate)}.
        </p>
      </fieldset>

      {/* Collapsible advanced preferences */}
      <div className="rounded-card border border-app-line bg-app-surface">
        <button
          type="button"
          aria-expanded={isAdvancedOpen}
          aria-controls="schedule-advanced-options"
          onClick={() => {
            soundService.click();
            setIsAdvancedOpen((open) => !open);
          }}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-card px-4 py-3 text-left text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
        >
          <span>Tùy chỉnh thêm (thời lượng mỗi ngày và mức tải tuần đầu)</span>
          <ChevronDown
            className={cn("size-4 shrink-0 text-app-ink-muted transition-transform", isAdvancedOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {isAdvancedOpen ? (
          <div id="schedule-advanced-options" className="space-y-5 border-t border-app-line px-4 py-4">
            <fieldset className="space-y-2">
              <legend className="text-[13px] font-semibold text-app-ink">
                Thời lượng dành cho mục tiêu mỗi ngày
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { value: "30min", label: "30 phút", hint: "Tối giản" },
                  { value: "1h", label: "1 giờ", hint: "Ổn định" },
                  { value: "1.5h", label: "1,5 giờ", hint: "Tăng tốc nhẹ" },
                  { value: "2h+", label: "2+ giờ", hint: "Chuyên sâu" },
                ].map((option) => {
                  const isActive = draft.dailyTimeBudget === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        soundService.click();
                        onChange("dailyTimeBudget", option.value);
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-[var(--app-radius-control)] border p-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                        isActive
                          ? "border-app-accent bg-app-accent-soft text-app-accent"
                          : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/40",
                      )}
                    >
                      <span className="text-[13px] font-semibold">{option.label}</span>
                      <span className="mt-0.5 text-[11px] opacity-80">{option.hint}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-[13px] font-semibold text-app-ink">Mức tải hành động tuần đầu</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { value: "lighter" as const, label: "Nhẹ nhàng" },
                  { value: "balanced" as const, label: "Cân bằng" },
                  { value: "push" as const, label: "Tăng tốc" },
                ].map((option) => {
                  const isActive = draft.tacticLoadPreference === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        soundService.click();
                        onChange("tacticLoadPreference", option.value);
                      }}
                      className={cn(
                        "flex flex-col items-start rounded-[var(--app-radius-control)] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                        isActive
                          ? "border-app-accent bg-app-accent-soft text-app-ink"
                          : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/40",
                      )}
                    >
                      <span className="text-[13px] font-semibold text-app-ink">{option.label}</span>
                      <span className="mt-0.5 text-[12px] text-app-ink-muted">{LOAD_HINTS[option.value]}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        ) : null}
      </div>
    </div>
  );
}
