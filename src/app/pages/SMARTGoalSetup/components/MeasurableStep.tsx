import { ChevronDown, Lightbulb, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import { cn } from "@/app/components/ui/utils";

import type { GoalArchetype } from "@/lib/smart-goal";
import { parseNumberInput } from "@/lib/smart-goal";

import { GoalArchetypeExamples } from "../../../components/GoalArchetypeExamples";
import { FieldError } from "../../../components/ui/field-error";
import { Input } from "../../../components/ui/input";
import { resolveFieldErrorDisplay } from "../../../utils/field-error-display";
import { FOCUS_AREA_EXAMPLES } from "../constants";
import type { SMARTData } from "../types";
import { ArchetypeHint } from "./ArchetypeHint";
import { helperTextClass, inputClass, labelClass, requiredMarkerClass } from "./formStyles";

function parseMetricAndUnit(metricName: string) {
  const openParenIndex = metricName.lastIndexOf("(");
  const closeParenIndex = metricName.lastIndexOf(")");
  if (openParenIndex !== -1 && closeParenIndex !== -1 && closeParenIndex > openParenIndex) {
    const name = metricName.substring(0, openParenIndex).trim();
    const unit = metricName.substring(openParenIndex + 1, closeParenIndex).trim();
    return { name, unit };
  }
  return { name: metricName, unit: "" };
}

interface MeasurableStepProps {
  smartData: SMARTData;
  setSmartData: Dispatch<SetStateAction<SMARTData>>;
  currentStepHasDraftContent: boolean;
  intentMetricHint?: string;
  intentArchetype?: GoalArchetype | null;
  archetype?: GoalArchetype;
  focusArea?: string;
}

export function MeasurableStep({
  smartData,
  setSmartData,
  currentStepHasDraftContent,
  intentMetricHint,
  intentArchetype,
  archetype,
  focusArea,
}: MeasurableStepProps) {
  const [blurredFields, setBlurredFields] = useState({ metricName: false, targetValue: false });
  const parsedInit = parseMetricAndUnit(smartData.measurable.metric_name);
  const [metricNameInput, setMetricNameInput] = useState(parsedInit.name);
  const [metricUnitInput, setMetricUnitInput] = useState(parsedInit.unit);

  useEffect(() => {
    const { name, unit } = parseMetricAndUnit(smartData.measurable.metric_name);
    setMetricNameInput(name);
    setMetricUnitInput(unit);
  }, [smartData.measurable.metric_name]);

  const handleNameChange = (newName: string) => {
    setMetricNameInput(newName);
    const newFullMetric = metricUnitInput ? `${newName} (${metricUnitInput})` : newName;
    setSmartData((previous) => ({
      ...previous,
      measurable: {
        ...previous.measurable,
        metric_name: newFullMetric,
      },
    }));
  };

  const handleUnitChange = (newUnit: string) => {
    setMetricUnitInput(newUnit);
    const newFullMetric = newUnit ? `${metricNameInput} (${newUnit})` : metricNameInput;
    setSmartData((previous) => ({
      ...previous,
      measurable: {
        ...previous.measurable,
        metric_name: newFullMetric,
      },
    }));
  };

  const activeArchetype = archetype ?? intentArchetype ?? "other";
  const parsedBaselineValue = parseNumberInput(smartData.measurable.baseline_value);
  const parsedTargetValue = parseNumberInput(smartData.measurable.target_value);
  const metricNameError = resolveFieldErrorDisplay(smartData.measurable.metric_name, [{ kind: "required" }], {
    touched: blurredFields.metricName,
    hasContent: currentStepHasDraftContent,
    messages: { required: "Chọn một chỉ số cụ thể để bắt đầu đo lường." },
  });
  const baselineInvalid = smartData.measurable.baseline_value.trim().length > 0 && parsedBaselineValue === undefined;
  const targetNotAboveBaseline =
    parsedBaselineValue !== undefined && parsedTargetValue !== undefined && parsedTargetValue <= parsedBaselineValue;
  const targetInvalid = parsedTargetValue === undefined || targetNotAboveBaseline;
  const showMetricNameError = metricNameError.showError;
  const showTargetError = targetInvalid && (blurredFields.targetValue || currentStepHasDraftContent);
  const activeMetricUnit = metricUnitInput.trim();
  const metricNameDescriptionIds = [
    showMetricNameError ? "smart-metric-name-error" : null,
    "smart-metric-name-hint",
    intentMetricHint ? "smart-metric-intent-hint" : null,
  ]
    .filter(Boolean)
    .join(" ");

  const unitSuggestions = (() => {
    if (focusArea === "Career") return ["đơn", "dự án", "giờ/tuần"];
    if (focusArea === "Finance") return ["triệu VNĐ", "%"];
    if (focusArea === "Health") return ["buổi/tuần", "km", "phút/ngày"];
    if (focusArea === "Education") return ["điểm", "từ mới", "chương"];
    if (focusArea === "Relationships") return ["buổi/tuần", "lần/tuần"];
    if (focusArea === "Family") return ["bữa tối/tuần", "buổi/tuần"];
    if (focusArea === "Personal Growth") return ["phút/ngày", "trang sách"];
    if (focusArea === "Leisure") return ["buổi/tuần", "giờ/tuần"];
    return ["buổi/tuần", "lần/tuần", "giờ/tuần", "%"];
  })();

  const suggestions = (() => {
    if (focusArea && FOCUS_AREA_EXAMPLES[focusArea]) {
      return FOCUS_AREA_EXAMPLES[focusArea].measurable.map((e) => ({
        label: `${e.name}: ${e.baseline} → ${e.target} ${e.unit}`,
        name: `${e.name} (${e.unit})`,
        baseline: e.baseline,
        target: e.target,
      }));
    }
    return [
      { label: "Chạy bộ: 0 → 3 buổi/tuần", name: "Số buổi chạy bộ (buổi/tuần)", baseline: "0", target: "3" },
      { label: "Đọc sách: 0 → 20 trang/ngày", name: "Số trang sách đọc (trang/ngày)", baseline: "0", target: "20" },
      { label: "Dự án: 0 → 1 sản phẩm", name: "Số sản phẩm hoàn thành (sản phẩm)", baseline: "0", target: "1" },
      { label: "Tiết kiệm: 0 → 20 triệu", name: "Số tiền tích lũy (triệu VNĐ)", baseline: "0", target: "20" },
    ];
  })();

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="smart-metric-name" className={labelClass}>
            Tên chỉ số đo lường
            <span className={requiredMarkerClass} aria-hidden="true">
              *
            </span>
            <span className="sr-only"> bắt buộc</span>
          </label>
          <Input
            id="smart-metric-name"
            placeholder="Ví dụ: Đơn ứng tuyển, Số buổi chạy bộ..."
            value={metricNameInput}
            onChange={(event) => handleNameChange(event.target.value)}
            onBlur={() => setBlurredFields((previous) => ({ ...previous, metricName: true }))}
            className={inputClass}
            aria-invalid={showMetricNameError}
            aria-describedby={metricNameDescriptionIds}
          />
          <p id="smart-metric-name-hint" className={helperTextClass}>
            Con số để đo tiến trình mỗi tuần.
          </p>
          {showMetricNameError ? (
            <FieldError id="smart-metric-name-error" message={metricNameError.message} role="alert" />
          ) : null}
        </div>

        <div>
          <label htmlFor="smart-metric-unit" className={labelClass}>
            Đơn vị đo lường
          </label>
          <Input
            id="smart-metric-unit"
            placeholder="Ví dụ: đơn, buổi/tuần, triệu VNĐ..."
            value={metricUnitInput}
            onChange={(event) => handleUnitChange(event.target.value)}
            className={inputClass}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unitSuggestions.map((unitItem) => (
              <button
                key={unitItem}
                type="button"
                onClick={() => handleUnitChange(unitItem)}
                className={cn(
                  "inline-flex min-h-8 items-center justify-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40",
                  metricUnitInput === unitItem
                    ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                    : "border-app-line bg-app-surface text-app-ink-soft hover:border-app-accent/40",
                )}
              >
                {unitItem}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="smart-baseline" className={labelClass}>
            Mức xuất phát <span className="font-normal text-app-ink-muted">(Tùy chọn)</span>
          </label>
          <div className="relative">
            <Input
              id="smart-baseline"
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="0"
              value={smartData.measurable.baseline_value}
              onChange={(event) =>
                setSmartData((previous) => ({
                  ...previous,
                  measurable: {
                    ...previous.measurable,
                    baseline_value: event.target.value,
                  },
                }))
              }
              className={cn(inputClass, activeMetricUnit ? "pr-24" : undefined)}
              aria-invalid={baselineInvalid}
              aria-describedby={baselineInvalid ? "smart-baseline-error smart-baseline-hint" : "smart-baseline-hint"}
            />
            {activeMetricUnit ? (
              <span className="pointer-events-none absolute right-2 top-1/2 max-w-[6.5rem] -translate-y-1/2 truncate rounded-full bg-app-bg-subtle px-2 py-0.5 text-[11px] font-semibold text-app-ink-muted">
                {activeMetricUnit}
              </span>
            ) : null}
          </div>
          <p id="smart-baseline-hint" className={helperTextClass}>
            Giá trị hiện tại; chưa có thì để trống.
          </p>
          {baselineInvalid ? <FieldError id="smart-baseline-error" message="Nhập con số hợp lệ." /> : null}
        </div>

        <div>
          <label htmlFor="smart-target" className={labelClass}>
            Mức đích
            <span className={requiredMarkerClass} aria-hidden="true">
              *
            </span>
          </label>
          <div className="relative">
            <Input
              id="smart-target"
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="20"
              value={smartData.measurable.target_value}
              onChange={(event) =>
                setSmartData((previous) => ({
                  ...previous,
                  measurable: {
                    ...previous.measurable,
                    target_value: event.target.value,
                  },
                }))
              }
              onBlur={() => setBlurredFields((previous) => ({ ...previous, targetValue: true }))}
              className={cn(inputClass, activeMetricUnit ? "pr-24" : undefined)}
              aria-invalid={showTargetError}
              aria-describedby={
                showTargetError
                  ? `${targetNotAboveBaseline ? "smart-target-error" : "smart-target-required-error"} smart-target-hint`
                  : "smart-target-hint"
              }
            />
            {activeMetricUnit ? (
              <span className="pointer-events-none absolute right-2 top-1/2 max-w-[6.5rem] -translate-y-1/2 truncate rounded-full bg-app-bg-subtle px-2 py-0.5 text-[11px] font-semibold text-app-ink-muted">
                {activeMetricUnit}
              </span>
            ) : null}
          </div>
          <p id="smart-target-hint" className={helperTextClass}>
            Phải cao hơn mức xuất phát.
          </p>
          {targetNotAboveBaseline ? (
            <FieldError id="smart-target-error" message="Mục tiêu cần lớn hơn mốc hiện tại" role="alert" />
          ) : null}
          {showTargetError && !targetNotAboveBaseline ? (
            <FieldError id="smart-target-required-error" message="Nhập mốc hợp lệ." role="alert" />
          ) : null}
        </div>
      </div>

      {intentMetricHint ? (
        <div
          data-testid="smart-intent-metric-hint"
          id="smart-metric-intent-hint"
          role="note"
          className="flex items-start gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-app-ink-soft"
        >
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
          <span>
            <span className="font-semibold text-app-ink">Gợi ý đo lường:</span> {intentMetricHint}
          </span>
        </div>
      ) : null}

      {/* Single collapsible disclosure for suggestions, tips, and archetype examples */}
      <details className="group rounded-card border border-app-line bg-app-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-3 text-[14px] font-semibold text-app-ink transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40 [&::-webkit-details-marker]:hidden">
          <span>Tùy chỉnh thêm (gợi ý chỉ số và mẹo chọn con số)</span>
          <ChevronDown
            className="size-4 shrink-0 text-app-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-4 border-t border-app-line px-4 py-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                onClick={() => {
                  setSmartData((previous) => ({
                    ...previous,
                    measurable: {
                      metric_name: suggestion.name,
                      baseline_value: suggestion.baseline,
                      target_value: suggestion.target,
                    },
                  }));
                  setBlurredFields({ metricName: true, targetValue: true });
                }}
                className="flex min-h-11 w-full items-start rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle px-3 py-2 text-left text-[13px] font-medium leading-snug text-app-ink transition-colors hover:border-app-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
              >
                <span className="break-words">{suggestion.label}</span>
              </button>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] bg-app-accent-soft p-3 text-[12px] leading-relaxed">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-accent">Nên đo được:</p>
                <p className="mt-0.5 text-app-ink-soft">“Số buổi vận động/tuần” hoặc “Số tiền tích lũy (triệu VNĐ).”</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-[var(--app-radius-control)] border border-app-status-error/20 bg-app-status-error/10 p-3 text-[12px] leading-relaxed">
              <X className="mt-0.5 size-4 shrink-0 text-app-status-error" strokeWidth={2.5} aria-hidden="true" />
              <div>
                <p className="font-semibold text-app-status-error">Tránh chung chung:</p>
                <p className="mt-0.5 text-app-ink-soft">“Học tập chăm chỉ hơn” hoặc “Vận động nhiều hơn.”</p>
              </div>
            </div>
          </div>

          <ArchetypeHint archetype={activeArchetype} variant="metric" />
          <GoalArchetypeExamples archetype={intentArchetype} variant="metric" />
        </div>
      </details>
    </div>
  );
}
