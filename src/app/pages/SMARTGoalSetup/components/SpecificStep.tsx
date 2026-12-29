import { ChevronDown, ChevronUp, Lightbulb, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useState } from "react";

import type { GoalArchetype } from "@/lib/smart-goal";
import { GoalArchetypeExamples } from "../../../components/GoalArchetypeExamples";
import { FieldError } from "../../../components/ui/field-error";
import { Textarea } from "../../../components/ui/textarea";
import { resolveFieldErrorDisplay } from "../../../utils/field-error-display";
import { FOCUS_AREA_EXAMPLES } from "../constants";
import type { SMARTData } from "../types";
import { ArchetypeHint } from "./ArchetypeHint";
import { ArchetypePicker } from "./ArchetypePicker";
import { labelClass, requiredMarkerClass, textareaClass } from "./formStyles";

interface SpecificStepProps {
  smartData: SMARTData;
  setSmartData: Dispatch<SetStateAction<SMARTData>>;
  placeholder?: string;
  showError: boolean;
  archetype?: GoalArchetype;
  inferredArchetype?: GoalArchetype;
  isArchetypeOverridden?: boolean;
  onArchetypeChange?: (archetype: GoalArchetype) => void;
  onArchetypeResetToInferred?: () => void;
  intentArchetype?: GoalArchetype | null;
  focusArea?: string;
}

export function SpecificStep({
  smartData,
  setSmartData,
  showError,
  archetype,
  inferredArchetype,
  isArchetypeOverridden,
  onArchetypeChange,
  onArchetypeResetToInferred,
  intentArchetype,
  focusArea,
}: SpecificStepProps) {
  const [hasBlurredGoalStatement, setHasBlurredGoalStatement] = useState(false);
  const [showGoalExamples, setShowGoalExamples] = useState(false);
  const specificLength = smartData.specific.goal_statement.trim().length;
  const activeArchetype = archetype ?? intentArchetype ?? "other";
  const specificError = resolveFieldErrorDisplay(
    smartData.specific.goal_statement.trim(),
    [{ kind: "required" }, { kind: "minLength", value: 10 }],
    {
      touched: hasBlurredGoalStatement,
      hasContent: specificLength > 0,
      forceShow: showError,
      messages: {
        required: "Mục tiêu cụ thể cần ít nhất 10 ký tự có nghĩa.",
        minLength: "Mục tiêu cụ thể cần ít nhất 10 ký tự có nghĩa.",
      },
    },
  );
  const showInlineError = specificError.showError;
  const specificDescribedBy = [
    "smart-specific-hint",
    "smart-specific-counter",
    showInlineError ? "smart-specific-error" : null,
  ]
    .filter(Boolean)
    .join(" ");
  const activeInferredArchetype = inferredArchetype ?? activeArchetype;

  const suggestions = (() => {
    if (focusArea && FOCUS_AREA_EXAMPLES[focusArea]) {
      return FOCUS_AREA_EXAMPLES[focusArea].specific;
    }
    const text = smartData.specific.goal_statement.toLowerCase();
    if (text.includes("chạy") || text.includes("gym") || text.includes("tập") || text.includes("thể dục")) {
      return [
        "Chạy bộ 3 buổi/tuần để tăng thể lực và cải thiện giấc ngủ",
        "Tập gym 4 buổi/tuần tập trung vào sức mạnh và thể lực",
        "Dậy sớm 30 phút để tập thể dục nhẹ nhàng mỗi ngày",
      ];
    }
    if (text.includes("ielts") || text.includes("tiếng anh") || text.includes("từ vựng")) {
      return [
        "Đạt 7.0 IELTS sau 12 tuần ôn luyện có hệ thống",
        "Học 20 từ vựng tiếng Anh mỗi ngày trong 3 tháng",
        "Luyện nói tiếng Anh 15 phút mỗi ngày với ứng dụng đối thoại",
      ];
    }
    if (text.includes("tiền") || text.includes("tài chính") || text.includes("tiết kiệm")) {
      return [
        "Tích lũy 20 triệu đồng quỹ khẩn cấp trong 3 tháng",
        "Cắt giảm 15% chi tiêu không cần thiết mỗi tháng",
        "Đầu tư 10% thu nhập vào quỹ dài hạn tự động",
      ];
    }
    if (text.includes("code") || text.includes("lập trình") || text.includes("react")) {
      return [
        "Hoàn thành khóa học React và xây 2 dự án cá nhân",
        "Làm chủ JavaScript nâng cao qua 30 bài tập thực tế",
        "Xây dựng danh mục sản phẩm lập trình với 3 bài mẫu hoàn chỉnh",
      ];
    }
    if (text.includes("viết") || text.includes("blog") || text.includes("sách")) {
      return [
        "Viết 6 bài chuyên sâu về chủ đề mình am hiểu",
        "Hoàn thành bản thảo 20.000 từ cho cuốn sách đầu tay",
        "Xuất bản 1 bài viết mỗi tuần trên nền tảng cá nhân",
      ];
    }
    if (text.includes("đọc") || text.includes("sách")) {
      return [
        "Đọc 12 cuốn sách trong năm, 1 cuốn mỗi tháng",
        "Dành 30 phút đọc sách mỗi tối trước khi ngủ",
        "Hoàn thành 1 cuốn sách phát triển bản thân mỗi tháng",
      ];
    }
    switch (activeArchetype) {
      case "habit_building":
        return [
          "Thói quen chạy bộ buổi sáng hằng ngày để nâng cao thể lực",
          "Đọc sách 30 trang mỗi tối trước khi đi ngủ",
          "Ghi chép chi tiêu cá nhân mỗi ngày để tối ưu ngân sách",
          "Dậy sớm 1 tiếng để tập trung cho mục tiêu quan trọng",
        ];
      case "skill_learning":
        return [
          "Làm chủ kiến thức nền tảng về lập trình web với React và Tailwind",
          "Luyện tập kỹ năng giao tiếp tiếng Anh trong môi trường công sở",
          "Nâng cao kỹ năng thiết kế bài trình bày chuyên nghiệp",
          "Hoàn thành chứng chỉ chuyên môn trong lĩnh vực của mình",
        ];
      case "project_completion":
        return [
          "Hoàn thành thiết kế và phát triển ứng dụng cá nhân đầu tiên",
          "Cải tạo, sắp xếp lại toàn bộ góc làm việc tại nhà",
          "Viết và xuất bản 3 bài viết chuyên sâu trên trang cá nhân",
          "Tổ chức 1 buổi chia sẻ nhỏ cho cộng đồng",
        ];
      case "financial_goal":
        return [
          "Thiết lập thêm một nguồn thu nhập phụ từ viết lách tự do",
          "Cắt giảm 15% các khoản chi tiêu không cần thiết",
          "Bắt đầu đầu tư tích lũy định kỳ hằng tháng",
          "Tích lũy quỹ khẩn cấp 3-6 tháng chi tiêu cần thiết",
        ];
      default:
        return [
          "Thiền định chánh niệm 15 phút mỗi ngày để giảm căng thẳng",
          "Hoàn thành khóa học trực tuyến nâng cao kiến thức chuyên ngành",
          "Dọn dẹp và tối giản hóa không gian sống mỗi tuần",
          "Dành 30 phút mỗi ngày để học một kỹ năng mới",
        ];
    }
  })();

  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <label htmlFor="smart-specific" className={labelClass}>
          Mục tiêu cụ thể của bạn
          <span className={requiredMarkerClass} aria-hidden="true">
            *
          </span>
          <span className="sr-only"> bắt buộc</span>
        </label>
        <Textarea
          id="smart-specific"
          placeholder="Ví dụ: Hoàn thành một dự án nổi bật có thể đưa vào hồ sơ năng lực..."
          value={smartData.specific.goal_statement}
          onChange={(event) =>
            setSmartData((previous) => ({
              ...previous,
              specific: {
                goal_statement: event.target.value,
              },
            }))
          }
          onBlur={() => setHasBlurredGoalStatement(true)}
          className={`${textareaClass} min-h-[132px] rounded-[var(--app-radius-control)] border-app-line bg-app-surface px-4 py-3 text-[15px] leading-relaxed shadow-none`}
          aria-invalid={showInlineError}
          aria-describedby={specificDescribedBy}
        />

        <div className="flex items-center justify-between gap-3 text-[12px] text-app-ink-muted">
          <span id="smart-specific-hint">Viết bằng một câu có kết quả bạn muốn đạt và nhìn thấy được.</span>
          <span
            id="smart-specific-counter"
            className={specificLength >= 10 ? "shrink-0 font-semibold text-app-accent" : "shrink-0 text-app-ink-muted"}
          >
            {specificLength}/10 ký tự
          </span>
        </div>

        {showInlineError ? (
          <FieldError id="smart-specific-error" message={specificError.message} role="alert" />
        ) : null}
      </div>

      {intentArchetype && intentArchetype !== "other" ? (
        <div className="rounded-card border border-app-line bg-app-surface px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowGoalExamples(!showGoalExamples)}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 text-left text-[13px] font-semibold text-app-ink-soft transition-colors hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
          >
            <span>Xem ví dụ yếu và mạnh</span>
            {showGoalExamples ? (
              <ChevronUp className="size-4 text-app-ink-muted" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-4 text-app-ink-muted" aria-hidden="true" />
            )}
          </button>
          {showGoalExamples ? (
            <div className="mt-3 border-t border-app-line pt-3">
              <GoalArchetypeExamples archetype={intentArchetype} variant="goal" />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Single collapsible disclosure for suggestions, tips, and goal-type selector */}
      <details className="group rounded-card border border-app-line bg-app-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-3 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 [&::-webkit-details-marker]:hidden">
          <span>Tùy chỉnh thêm (câu mẫu, mẹo viết và loại mục tiêu)</span>
          <ChevronDown
            className="size-4 shrink-0 text-app-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-4 border-t border-app-line px-4 py-4">
          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-app-ink">Câu mẫu tham khảo</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {suggestions.slice(0, 4).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setSmartData((previous) => ({
                      ...previous,
                      specific: { goal_statement: suggestion },
                    }));
                    setHasBlurredGoalStatement(true);
                  }}
                  className="min-h-11 rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle px-3 py-2 text-left text-[13px] font-medium leading-snug text-app-ink-soft transition-colors hover:border-app-accent/40 hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft p-3 text-[12px] leading-relaxed">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-accent">Nên viết cụ thể:</p>
                <p className="mt-0.5 text-app-ink-soft">
                  “Hoàn thành khóa học React và tự làm 1 trang web cá nhân.”
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] border border-app-status-error/20 bg-app-status-error/10 p-3 text-[12px] leading-relaxed">
              <X className="mt-0.5 size-4 shrink-0 text-app-status-error" strokeWidth={2.5} aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-status-error">Tránh viết mơ hồ:</p>
                <p className="mt-0.5 text-app-ink-soft">“Học lập trình tốt hơn” hoặc “Làm việc chăm hơn.”</p>
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-app-line pt-3">
            <ArchetypePicker
              archetype={activeArchetype}
              inferredArchetype={activeInferredArchetype}
              isUserOverridden={Boolean(isArchetypeOverridden)}
              onChange={onArchetypeChange ?? (() => {})}
              onResetToInferred={onArchetypeResetToInferred ?? (() => {})}
            />
            <ArchetypeHint archetype={activeArchetype} variant="antiPattern" showArchetypeTag={false} />
          </div>
        </div>
      </details>
    </div>
  );
}
