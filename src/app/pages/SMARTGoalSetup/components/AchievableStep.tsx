import { ChevronDown, Lightbulb, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useState } from "react";
import { cn } from "@/app/components/ui/utils";
import { parseNumberInput } from "@/lib/smart-goal";
import type { GoalArchetype } from "@/lib/smart-goal/goalArchetypes";

import { FieldError } from "../../../components/ui/field-error";
import { Textarea } from "../../../components/ui/textarea";
import { FOCUS_AREA_EXAMPLES } from "../constants";
import type { SMARTData } from "../types";
import { ArchetypeHint } from "./ArchetypeHint";
import { helperTextClass, labelClass, requiredMarkerClass, textareaClass } from "./formStyles";

interface AchievableStepProps {
  smartData: SMARTData;
  setSmartData: Dispatch<SetStateAction<SMARTData>>;
  currentStepHasDraftContent: boolean;
  archetype: GoalArchetype;
  focusArea?: string;
}

const getDailyCommitmentString = (weeklyHours: number) => {
  if (weeklyHours <= 0) return "";
  const dailyMinutes = Math.round((weeklyHours * 60) / 7);
  if (dailyMinutes < 60) {
    return `khoảng ${dailyMinutes} phút mỗi ngày`;
  }
  const dailyHours = weeklyHours / 7;
  return `khoảng ${dailyHours.toFixed(1).replace(".0", "")} giờ mỗi ngày`;
};

export function AchievableStep({
  smartData,
  setSmartData,
  currentStepHasDraftContent,
  archetype,
  focusArea,
}: AchievableStepProps) {
  const [hasBlurredWeeklyHours, setHasBlurredWeeklyHours] = useState(false);

  const parsedWeeklyHours = parseNumberInput(smartData.achievable.weekly_time_commitment_hours) ?? 0;
  const weeklyHoursInvalid = parsedWeeklyHours <= 0;
  const showWeeklyHoursError = weeklyHoursInvalid && (hasBlurredWeeklyHours || currentStepHasDraftContent);

  const feasibilityLabel =
    parsedWeeklyHours === 0
      ? "Chưa chọn"
      : parsedWeeklyHours <= 3
        ? "Nhẹ nhàng (Dễ duy trì)"
        : parsedWeeklyHours <= 8
          ? "Cân bằng (Cần đều đặn)"
          : parsedWeeklyHours <= 15
            ? "Nỗ lực lớn (Cần ưu tiên cao)"
            : "Rủi ro quá tải (Khó giữ nhịp dài hạn)";

  const handleHoursChange = (val: string) => {
    setSmartData((previous) => ({
      ...previous,
      achievable: {
        ...previous.achievable,
        weekly_time_commitment_hours: val,
      },
    }));
  };

  const skillSuggestions = (() => {
    if (focusArea && FOCUS_AREA_EXAMPLES[focusArea]) {
      return [...new Set(FOCUS_AREA_EXAMPLES[focusArea].achievable.flatMap((a) => a.skills.split(",").map((s) => s.trim())))];
    }
    return ["Quản lý thời gian", "Kỷ luật thực thi", "Tự quan sát và điều chỉnh"];
  })();

  const resourceSuggestions = (() => {
    if (focusArea && FOCUS_AREA_EXAMPLES[focusArea]) {
      return [...new Set(FOCUS_AREA_EXAMPLES[focusArea].achievable.flatMap((a) => a.resources.split(",").map((r) => r.trim())))];
    }
    return ["Lịch tuần cá nhân", "Không gian yên tĩnh", "Người đồng hành"];
  })();

  const appendToField = (field: "required_skills" | "support_resources", value: string) => {
    setSmartData((previous) => {
      const current = previous.achievable[field].trim();
      const updated = current ? `${current}, ${value}` : value;
      return {
        ...previous,
        achievable: {
          ...previous.achievable,
          [field]: updated,
        },
      };
    });
  };

  return (
    <div className="space-y-4">
      {/* Primary weekly hours control */}
      <div className="space-y-4 rounded-card border border-app-line bg-app-surface p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="smart-weekly-hours-slider" className={labelClass}>
            Thời gian bạn dành cho mục tiêu mỗi tuần
            <span className={requiredMarkerClass} aria-hidden="true">
              *
            </span>
            <span className="sr-only"> bắt buộc</span>
          </label>
          <span className="shrink-0 font-serif text-[22px] font-bold tabular-nums text-app-accent">
            {parsedWeeklyHours} giờ
          </span>
        </div>

        <input
          id="smart-weekly-hours-slider"
          type="range"
          min="1"
          max="24"
          step="1"
          value={parsedWeeklyHours || 1}
          onChange={(e) => handleHoursChange(e.target.value)}
          onBlur={() => setHasBlurredWeeklyHours(true)}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-app-line accent-app-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 focus-visible:ring-offset-2"
          aria-invalid={showWeeklyHoursError}
          aria-describedby={showWeeklyHoursError ? "smart-weekly-hours-error" : undefined}
        />

        <div className="flex items-center justify-between text-[12px] text-app-ink-muted">
          <span>1 giờ</span>
          <span>12 giờ</span>
          <span>24 giờ</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {["2", "4", "6", "8", "12"].map((hours) => (
            <button
              key={hours}
              type="button"
              onClick={() => {
                handleHoursChange(hours);
                setHasBlurredWeeklyHours(true);
              }}
              className={cn(
                "inline-flex min-h-9 items-center justify-center rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                parsedWeeklyHours === Number(hours)
                  ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                  : "border-app-line bg-app-bg-subtle text-app-ink-soft hover:border-app-accent/40",
              )}
            >
              {hours} giờ/tuần
            </button>
          ))}
        </div>

        <p className="text-[13px] text-app-ink-muted">
          {feasibilityLabel}
          {parsedWeeklyHours > 0 ? ` · ${getDailyCommitmentString(parsedWeeklyHours)}.` : ""}
        </p>

        {showWeeklyHoursError ? (
          <FieldError id="smart-weekly-hours-error" message="Nhập số giờ mỗi tuần lớn hơn 0." role="alert" />
        ) : null}
      </div>

      {/* Single collapsible disclosure for skills, resources, tips, and archetype hints */}
      <details className="group rounded-card border border-app-line bg-app-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-3 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 [&::-webkit-details-marker]:hidden">
          <span>Tùy chỉnh thêm (kỹ năng, nguồn lực hỗ trợ và gợi ý giữ nhịp)</span>
          <ChevronDown
            className="size-4 shrink-0 text-app-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-5 border-t border-app-line px-4 py-4">
          <div className="space-y-2">
            <label htmlFor="smart-required-skills" className={labelClass}>
              Kỹ năng bạn muốn tập trung rèn luyện
            </label>
            <Textarea
              id="smart-required-skills"
              placeholder="Ví dụ: Lập kế hoạch tuần, trình bày sản phẩm..."
              value={smartData.achievable.required_skills}
              onChange={(event) =>
                setSmartData((previous) => ({
                  ...previous,
                  achievable: {
                    ...previous.achievable,
                    required_skills: event.target.value,
                  },
                }))
              }
              className={`${textareaClass} min-h-[76px]`}
            />
            <div className="flex flex-wrap gap-1.5">
              {skillSuggestions.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => appendToField("required_skills", skill)}
                  className="inline-flex min-h-8 items-center rounded-full border border-app-line bg-app-bg-subtle px-2.5 py-1 text-[12px] font-medium text-app-ink-soft hover:border-app-accent/40 hover:text-app-ink"
                >
                  + {skill}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="smart-support-resources" className={labelClass}>
              Nguồn lực và công cụ hỗ trợ bạn
            </label>
            <Textarea
              id="smart-support-resources"
              placeholder="Ví dụ: Lịch tuần cá nhân, sách chuyên ngành, người hướng dẫn..."
              value={smartData.achievable.support_resources}
              onChange={(event) =>
                setSmartData((previous) => ({
                  ...previous,
                  achievable: {
                    ...previous.achievable,
                    support_resources: event.target.value,
                  },
                }))
              }
              className={`${textareaClass} min-h-[76px]`}
            />
            <div className="flex flex-wrap gap-1.5">
              {resourceSuggestions.map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => appendToField("support_resources", res)}
                  className="inline-flex min-h-8 items-center rounded-full border border-app-line bg-app-bg-subtle px-2.5 py-1 text-[12px] font-medium text-app-ink-soft hover:border-app-accent/40 hover:text-app-ink"
                >
                  + {res}
                </button>
              ))}
            </div>
            <p className={helperTextClass}>Chọn nguồn lực bạn đã có sẵn hoặc dễ tiếp cận ngay tuần đầu.</p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft p-3 text-[12px] leading-relaxed">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-accent">Nên chọn:</p>
                <p className="mt-0.5 text-app-ink-soft">“Khóa học đã mua sẵn” hoặc “1 người bạn cùng tham gia.”</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] border border-app-status-error/20 bg-app-status-error/10 p-3 text-[12px] leading-relaxed">
              <X className="mt-0.5 size-4 shrink-0 text-app-status-error" strokeWidth={2.5} aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-status-error">Tránh:</p>
                <p className="mt-0.5 text-app-ink-soft">Nguồn lực chưa chắc chắn hoặc phụ thuộc hoàn toàn vào người khác.</p>
              </div>
            </div>
          </div>

          <ArchetypeHint archetype={archetype} variant="leadAction" />
        </div>
      </details>
    </div>
  );
}
