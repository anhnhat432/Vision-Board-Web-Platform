import { ChevronDown, Lightbulb, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useState } from "react";
import type { GoalArchetype } from "@/lib/smart-goal/goalArchetypes";
import { FieldError } from "../../../components/ui/field-error";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import { resolveFieldErrorDisplay } from "../../../utils/field-error-display";
import { FOCUS_AREA_EXAMPLES } from "../constants";
import type { SMARTData } from "../types";
import { helperTextClass, inputClass, labelClass, requiredMarkerClass, textareaClass } from "./formStyles";

interface RelevantStepProps {
  smartData: SMARTData;
  setSmartData: Dispatch<SetStateAction<SMARTData>>;
  currentStepHasDraftContent: boolean;
  archetype?: GoalArchetype;
  focusArea?: string;
}

export function RelevantStep({
  smartData,
  setSmartData,
  currentStepHasDraftContent,
  archetype,
  focusArea,
}: RelevantStepProps) {
  const [hasBlurredMotivation, setHasBlurredMotivation] = useState(false);
  const motivationError = resolveFieldErrorDisplay(
    smartData.relevant.motivation_reason.trim(),
    [{ kind: "required" }, { kind: "minLength", value: 15 }],
    {
      touched: hasBlurredMotivation,
      hasContent: currentStepHasDraftContent,
      messages: {
        required: "Hãy viết chi tiết hơn một chút (tối thiểu 15 ký tự) để làm rõ động lực cốt lõi.",
        minLength: "Hãy viết chi tiết hơn một chút (tối thiểu 15 ký tự) để làm rõ động lực cốt lõi.",
      },
    },
  );
  const showMotivationError = motivationError.showError;

  const archetypeSuggestions = () => {
    switch (archetype) {
      case "habit_building":
        return [
          {
            reason: "Duy trì lối sống lành mạnh, năng động và tăng năng lượng mỗi ngày",
            alignment: "Sức khỏe & Thân tâm",
          },
          {
            reason: "Cải thiện sự tập trung, rèn tính nhất quán và giảm căng thẳng",
            alignment: "Phát triển bản thân",
          },
        ];
      case "skill_learning":
        return [
          {
            reason: "Gia tăng năng lực chuyên môn, tự tin mở rộng cơ hội thăng tiến",
            alignment: "Sự nghiệp & Công việc",
          },
          {
            reason: "Làm chủ kiến thức mới và tự tin giải quyết bài toán thực tế",
            alignment: "Học tập & Trí tuệ",
          },
        ];
      case "project_completion":
        return [
          {
            reason: "Hiện thực hóa ý tưởng ấp ủ và tạo ra sản phẩm thực tế của riêng mình",
            alignment: "Dự án cá nhân",
          },
          {
            reason: "Tạo nền tảng vững chắc và khẳng định năng lực cho bước tiếp theo",
            alignment: "Sự nghiệp & Uy tín",
          },
        ];
      case "financial_goal":
        return [
          {
            reason: "Xây dựng quỹ dự phòng tài chính an toàn, bảo vệ bản thân trước rủi ro",
            alignment: "Tài chính & Tích lũy",
          },
          {
            reason: "Giảm lo âu về tiền bạc để tập trung vào các mục tiêu ý nghĩa hơn",
            alignment: "Tâm lý & Tài chính",
          },
        ];
      default:
        return [
          {
            reason: "Nâng cấp phiên bản bản thân tốt hơn, hoàn thành cam kết và rèn tính nhất quán",
            alignment: "Phát triển bản thân",
          },
          {
            reason: "Sắp xếp lại nhịp sống cân bằng, giảm căng thẳng và tạo không gian thư thái",
            alignment: "Cân bằng cuộc sống",
          },
        ];
    }
  };

  const suggestions = (() => {
    if (focusArea && FOCUS_AREA_EXAMPLES[focusArea]) {
      const examples = FOCUS_AREA_EXAMPLES[focusArea].relevant;
      return examples.length >= 3 ? examples : [...examples, ...archetypeSuggestions()].slice(0, 4);
    }
    return archetypeSuggestions();
  })();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="smart-relevant-reason" className={labelClass}>
          Vì sao mục tiêu này thực sự quan trọng với bạn?
          <span className={requiredMarkerClass} aria-hidden="true">
            *
          </span>
          <span className="sr-only"> bắt buộc</span>
        </label>
        <Textarea
          id="smart-relevant-reason"
          placeholder="Ví dụ: Để tích lũy quỹ dự phòng giúp gia đình an tâm trước biến cố..."
          value={smartData.relevant.motivation_reason}
          onChange={(event) =>
            setSmartData((previous) => ({
              ...previous,
              relevant: {
                ...previous.relevant,
                motivation_reason: event.target.value,
              },
            }))
          }
          onBlur={() => setHasBlurredMotivation(true)}
          className={`${textareaClass} min-h-[124px] rounded-[var(--app-radius-control)] border-app-line bg-app-surface px-4 py-3 text-[15px] leading-relaxed shadow-none`}
          aria-invalid={showMotivationError}
          aria-describedby={showMotivationError ? "smart-relevant-reason-error" : undefined}
        />

        {showMotivationError ? (
          <FieldError id="smart-relevant-reason-error" message={motivationError.message} role="alert" />
        ) : null}
      </div>

      {/* Single collapsible disclosure for suggestions, tips, and optional life alignment */}
      <details className="group rounded-card border border-app-line bg-app-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-3 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 [&::-webkit-details-marker]:hidden">
          <span>Tùy chỉnh thêm (gợi ý lý do, khía cạnh liên kết và mẹo viết)</span>
          <ChevronDown
            className="size-4 shrink-0 text-app-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-4 border-t border-app-line px-4 py-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.reason}
                type="button"
                onClick={() => {
                  setSmartData((previous) => ({
                    ...previous,
                    relevant: {
                      motivation_reason: suggestion.reason,
                      life_dimension_alignment: suggestion.alignment,
                    },
                  }));
                  setHasBlurredMotivation(true);
                }}
                className="flex min-h-11 w-full items-start rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle px-3 py-2 text-left text-[13px] font-medium leading-snug text-app-ink transition-colors hover:border-app-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              >
                <span className="break-words">
                  {suggestion.reason}{" "}
                  <span className="text-[11px] text-app-ink-muted">({suggestion.alignment})</span>
                </span>
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="smart-life-alignment" className={labelClass}>
              Khía cạnh cuộc sống bạn muốn liên kết (tùy chọn)
            </label>
            <Input
              id="smart-life-alignment"
              placeholder="Ví dụ: Sự nghiệp, Tài chính, Sức khỏe..."
              value={smartData.relevant.life_dimension_alignment}
              onChange={(event) =>
                setSmartData((previous) => ({
                  ...previous,
                  relevant: {
                    ...previous.relevant,
                    life_dimension_alignment: event.target.value,
                  },
                }))
              }
              className={inputClass}
            />
            <p className={helperTextClass}>Bạn có thể bỏ trống nếu lý do ở trên đã chỉ rõ khía cạnh liên quan.</p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft p-3 text-[12px] leading-relaxed">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-accent">Nên viết rõ:</p>
                <p className="mt-0.5 text-app-ink-soft">“Để có quỹ khẩn cấp giúp gia đình an tâm trước rủi ro.”</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] border border-app-status-error/20 bg-app-status-error/10 p-3 text-[12px] leading-relaxed">
              <X className="mt-0.5 size-4 shrink-0 text-app-status-error" strokeWidth={2.5} aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-status-error">Tránh chung chung:</p>
                <p className="mt-0.5 text-app-ink-soft">“Kiếm nhiều tiền hơn” hoặc “Vì tôi thích thế.”</p>
              </div>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
