import { type ReactNode, useState } from "react";
import { stripPerWeekUnitSuffix } from "../../utils/storage-twelve-week";
import { LOAD_OPTIONS, REVIEW_DAYS, STATUS_OPTIONS } from "../../utils/twelve-week-system-ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import type { TwelveWeekSettingsTabProps } from "./TwelveWeekSettingsShared";

type TwelveWeekCycleSettingsPanelProps = Pick<
  TwelveWeekSettingsTabProps,
  | "system"
  | "onReviewDayChange"
  | "onReminderTimeChange"
  | "onLoadPreferenceChange"
  | "onStatusChange"
  | "onTacticPriorityChange"
  | "onTacticTypeChange"
>;

function SettingsControlRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-app-ink">{label}</p>
        {description ? <p className="mt-0.5 text-[13px] leading-relaxed text-app-ink-muted">{description}</p> : null}
      </div>
      <div className="w-full shrink-0 sm:w-[172px]">{children}</div>
    </div>
  );
}

export function TwelveWeekCycleSettingsPanel({
  system,
  onReviewDayChange,
  onReminderTimeChange,
  onLoadPreferenceChange,
  onStatusChange,
  onTacticPriorityChange,
  onTacticTypeChange,
}: TwelveWeekCycleSettingsPanelProps) {
  const [pendingReviewDay, setPendingReviewDay] = useState<string | null>(null);

  const handleReviewDayChange = (value: string) => {
    if (value === system.reviewDay) return;
    setPendingReviewDay(value);
  };

  const handleConfirmReviewDayChange = () => {
    if (!pendingReviewDay) return;
    onReviewDayChange(pendingReviewDay);
    setPendingReviewDay(null);
  };

  return (
    <>
      <AlertDialog open={pendingReviewDay !== null} onOpenChange={(open) => !open && setPendingReviewDay(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Đổi ngày đánh giá tuần?</AlertDialogTitle>
            <AlertDialogDescription>
              Đổi ngày đánh giá sẽ điều chỉnh lịch việc các tuần còn lại (các tuần đã đánh giá không đổi). Bạn muốn tiếp
              tục?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmReviewDayChange}>Đồng ý đổi</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div data-tour-id="system-settings-panel" className="min-w-0 space-y-6">
        {/* 1. Weekly cadence card matching mockup 31 */}
        <section aria-labelledby="weekly-cadence-heading" className="space-y-3">
          <h3 id="weekly-cadence-heading" className="font-serif text-[20px] font-bold text-app-ink">
            Nhịp tuần
          </h3>

          <div className="divide-y divide-app-line rounded-card border border-app-line bg-app-surface">
            <SettingsControlRow label="Ngày đánh giá" description="Ngày bạn khóa tuần và nhìn lại">
              <Select value={system.reviewDay} onValueChange={handleReviewDayChange}>
                <SelectTrigger
                  id="review-day"
                  aria-label="Chọn ngày đánh giá"
                  className="min-h-10 border-app-line bg-app-surface text-[14px] font-medium hover:border-app-line-strong"
                >
                  <SelectValue placeholder="Chọn ngày đánh giá" />
                </SelectTrigger>
                <SelectContent>
                  {REVIEW_DAYS.map((day) => (
                    <SelectItem key={day.value} value={day.value}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingsControlRow>

            <SettingsControlRow label="Giờ nhắc" description="Nhắc check-in và đánh giá">
              <Input
                id="reminder-time"
                value={system.dailyReminderTime || "19:30"}
                onChange={(event) => onReminderTimeChange(event.target.value)}
                type="time"
                aria-label="Chọn giờ nhắc"
                className="min-h-10 border-app-line bg-app-surface text-[14px] font-medium hover:border-app-line-strong"
              />
            </SettingsControlRow>

            <SettingsControlRow label="Nhịp tuần" description="Nhẹ, cân bằng hoặc đẩy mạnh">
              <Select value={system.tacticLoadPreference || "balanced"} onValueChange={onLoadPreferenceChange}>
                <SelectTrigger
                  id="week-load"
                  aria-label="Chọn nhịp tuần"
                  className="min-h-10 border-app-line bg-app-surface text-[14px] font-medium hover:border-app-line-strong"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LOAD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingsControlRow>

            <SettingsControlRow label="Trạng thái">
              <Select value={system.status} onValueChange={onStatusChange}>
                <SelectTrigger
                  id="cycle-status"
                  aria-label="Chọn trạng thái chu kỳ"
                  className="min-h-10 border-app-line bg-app-surface text-[14px] font-medium hover:border-app-line-strong"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingsControlRow>
          </div>
        </section>

        {/* 2. Lead indicator order card matching mockup 31 */}
        <section aria-labelledby="tactic-order-heading" className="min-w-0 space-y-3">
          <div>
            <h3 id="tactic-order-heading" className="font-serif text-[20px] font-bold text-app-ink">
              Thứ tự việc lặp lại
            </h3>
            <p className="mt-1 text-[14px] leading-relaxed text-app-ink-muted">
              Việc cốt lõi được tính điểm tuần trước, việc tùy chọn làm khi còn sức.
            </p>
          </div>

          <div className="divide-y divide-app-line rounded-card border border-app-line bg-app-surface">
            {system.leadIndicators.length > 0 ? (
              system.leadIndicators.map((indicator, index) => {
                const isOptional = indicator.type === "optional";

                return (
                  <div
                    key={indicator.id || indicator.name}
                    className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        aria-hidden="true"
                        className="w-5 shrink-0 font-serif text-[20px] font-bold tabular-nums text-app-ink"
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-[15px] font-semibold text-app-ink">{indicator.name}</p>
                        <p className="mt-0.5 text-[13px] text-app-ink-muted">
                          {indicator.target || "1"} {stripPerWeekUnitSuffix(indicator.unit, "lần")} mỗi tuần
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                      <Select
                        value={String(indicator.priority ?? index + 1)}
                        onValueChange={(value) => onTacticPriorityChange(indicator.id, value)}
                      >
                        <SelectTrigger
                          id={`tactic-priority-${index}`}
                          aria-label={`Chọn thứ tự ưu tiên cho việc lặp lại ${indicator.name}`}
                          className="min-h-10 w-[72px] border-app-line bg-app-surface text-[13px] font-medium hover:border-app-line-strong"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from(
                            { length: system.leadIndicators.length },
                            (_, optionIndex) => optionIndex + 1,
                          ).map((priority) => (
                            <SelectItem key={priority} value={String(priority)}>
                              #{priority}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select
                        value={isOptional ? "optional" : "core"}
                        onValueChange={(value) => onTacticTypeChange(indicator.id, value)}
                      >
                        <SelectTrigger
                          id={`tactic-type-${index}`}
                          aria-label={`Chọn loại việc lặp lại ${indicator.name}`}
                          className="min-h-10 w-[124px] border-app-line bg-app-surface text-[14px] font-medium hover:border-app-line-strong"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="core">Cốt lõi</SelectItem>
                          <SelectItem value="optional">Tùy chọn</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="px-5 py-5 text-[14px] leading-relaxed text-app-ink-muted">
                Chưa có việc lặp lại. Thêm việc lặp lại khi thiết lập kế hoạch để sắp xếp thứ tự tại đây.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
