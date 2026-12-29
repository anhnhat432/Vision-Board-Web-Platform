import { Award, CalendarDays, CheckCircle, ClipboardCheck, Flag, Target, Zap } from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import type { TwelveWeekSetupDraft } from "@/app/pages/12WeekSetup/types";

interface PlanPreviewLabProps {
  draft: TwelveWeekSetupDraft;
  previewPlan: {
    vision: string;
    weeks: Array<{
      weekNumber: number;
      focus: string;
      expectedOutput: string;
      leadMetrics: Array<{ name: string; weeklyTarget: number }>;
      tasks: Array<{ id: string; title: string; scheduledDate: string }>;
    }>;
  };
}

const formatDateLabel = (value: string) => {
  if (!value) return "Chưa chọn";

  return new Date(value).toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
  });
};

const REVIEW_DAY_LABELS: Record<string, string> = {
  Monday: "Thứ Hai",
  Tuesday: "Thứ Ba",
  Wednesday: "Thứ Tư",
  Thursday: "Thứ Năm",
  Friday: "Thứ Sáu",
  Saturday: "Thứ Bảy",
  Sunday: "Chủ nhật",
};

const formatReviewDayLabel = (value: string) => REVIEW_DAY_LABELS[value] ?? (value || "Chưa chọn");

export function PlanPreviewLab({ draft, previewPlan }: PlanPreviewLabProps) {
  const week1 = previewPlan.weeks.find((week) => week.weekNumber === 1);
  const leadMetrics = week1?.leadMetrics ?? [];
  const weekOneTasks = week1?.tasks ?? [];
  const repeatedItems = leadMetrics.slice(0, 4);
  const lagMetricLabel = draft.lagMetricName.trim()
    ? `${draft.lagMetricName.trim()}: ${[draft.lagMetricTarget.trim(), draft.lagMetricUnit.trim()].filter(Boolean).join(" ")}`.trim()
    : "";

  return (
    <div className="space-y-5">
      {/* Tóm tắt chu kỳ */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-serif text-[18px] font-bold text-app-ink">Tóm tắt lộ trình 12 tuần</h4>
          <Badge variant="neutral">12 tuần</Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-app-ink-muted">
              <Award className="size-4 text-app-accent" aria-hidden="true" />
              <span>Đích đến tuần 12</span>
            </div>
            <p className="mt-1.5 break-words text-[13px] font-semibold leading-relaxed text-app-ink">
              {draft.week12Outcome || "Chưa có nội dung"}
            </p>
          </div>

          <div className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-app-ink-muted">
              <Zap className="size-4 text-app-accent" aria-hidden="true" />
              <span>Chỉ số kết quả</span>
            </div>
            <p className="mt-1.5 break-words text-[13px] font-semibold text-app-accent">
              {lagMetricLabel || "Chưa có chỉ số kết quả"}
            </p>
          </div>

          <div className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-app-ink-muted">
              <CalendarDays className="size-4 text-app-accent" aria-hidden="true" />
              <span>Ngày bắt đầu</span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-app-ink">{formatDateLabel(draft.startDate)}</p>
          </div>

          <div className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle p-3.5 sm:col-span-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-app-ink-muted">
              <Target className="size-4 text-app-accent" aria-hidden="true" />
              <span>Động lực chính</span>
            </div>
            <p className="mt-1.5 break-words text-[13px] italic leading-relaxed text-app-ink">
              “{draft.vision12Week || "Chưa có nội dung"}”
            </p>
          </div>

          <div className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-app-ink-muted">
              <CalendarDays className="size-4 text-app-accent" aria-hidden="true" />
              <span>Ngày nhìn lại tuần</span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-app-ink">{formatReviewDayLabel(draft.reviewDay)}</p>
          </div>
        </div>
      </section>

      {/* 4 cột mốc */}
      <section className="space-y-3 border-t border-app-line pt-4">
        <h4 className="text-[14px] font-semibold text-app-ink">Các cột mốc chính</h4>
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            {
              code: "T1",
              title: "Tuần 1: Khởi động",
              detail: "Chạy đà và giữ nhịp cho các việc lặp lại.",
              solid: true,
            },
            {
              code: "T4",
              title: "Tuần 4: Tạo đà",
              detail: draft.week4Milestone || "Có thói quen đều đặn đầu tiên.",
              solid: false,
            },
            {
              code: "T8",
              title: "Tuần 8: Giữ nhịp",
              detail: draft.week8Milestone || "Hoàn thành phần lớn khối lượng.",
              solid: false,
            },
            {
              code: "T12",
              title: "Tuần 12: Đích đến",
              detail: `“${draft.week12Outcome || "Chạm mốc mục tiêu đã chọn."}”`,
              solid: true,
            },
          ].map((milestone) => (
            <div key={milestone.code} className="flex items-start gap-2.5 sm:flex-col">
              <span
                className={
                  milestone.solid
                    ? "flex size-8 shrink-0 items-center justify-center rounded-full bg-app-accent text-[12px] font-bold text-[var(--app-ink-on-accent)]"
                    : "flex size-8 shrink-0 items-center justify-center rounded-full border border-app-accent bg-app-accent-soft text-[12px] font-bold text-app-accent"
                }
              >
                {milestone.code}
              </span>
              <div className="min-w-0">
                <h5 className="text-[13px] font-semibold text-app-ink">{milestone.title}</h5>
                <p className="mt-0.5 break-words text-[12px] leading-relaxed text-app-ink-muted">
                  {milestone.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Việc lặp lại hằng tuần */}
      <section className="space-y-3 border-t border-app-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[14px] font-semibold text-app-ink">Hành động lặp lại mỗi tuần</h4>
          <Badge variant="neutral">{leadMetrics.length} hành động</Badge>
        </div>

        <div className="flex gap-2.5 rounded-[var(--app-radius-control)] bg-app-bg-subtle p-3 text-[12px] leading-relaxed text-app-ink-soft">
          <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
          <p>
            Điểm thực thi hằng tuần được tính dựa trên mức độ bạn hoàn thành các việc lặp lại này so với cam kết ban đầu.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {repeatedItems.length > 0 ? (
            repeatedItems.map((leadMetric) => (
              <div
                key={leadMetric.name}
                className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle p-3"
              >
                <p className="flex min-w-0 items-start gap-1.5 text-[13px] font-semibold text-app-ink">
                  <CheckCircle className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
                  <span className="min-w-0 break-words">{leadMetric.name}</span>
                </p>
                <p className="mt-1 text-[12px] text-app-ink-muted">
                  Mục tiêu tuần: <span className="font-semibold text-app-accent">{leadMetric.weeklyTarget} lần / tuần</span>
                </p>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-app-ink-muted">Chưa có việc lặp lại.</p>
          )}
        </div>
      </section>

      {/* Trọng tâm tuần 1 */}
      <section className="space-y-3 border-t border-app-line pt-4">
        <h4 className="text-[14px] font-semibold text-app-ink">Trọng tâm và các buổi tuần 1</h4>
        {week1 ? (
          <div className="space-y-3 text-[13px] leading-relaxed text-app-ink-soft">
            {week1.focus ? (
              <p className="flex min-w-0 items-start gap-2">
                <Target className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
                <span className="min-w-0 break-words">
                  <strong className="font-semibold text-app-ink">Trọng tâm tuần 1:</strong> {week1.focus}
                </span>
              </p>
            ) : null}
            {week1.expectedOutput ? (
              <p className="flex min-w-0 items-start gap-2 whitespace-pre-line">
                <Flag className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
                <span className="min-w-0 break-words">
                  <strong className="font-semibold text-app-ink">Kết quả dự kiến:</strong> {week1.expectedOutput}
                </span>
              </p>
            ) : null}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {weekOneTasks.slice(0, 4).map((task) => (
                <div
                  key={task.id}
                  className="rounded-[var(--app-radius-control)] border border-app-line bg-app-bg-subtle px-3.5 py-2.5"
                >
                  <p className="flex min-w-0 items-start gap-1.5 font-semibold text-app-ink">
                    <CheckCircle className="mt-0.5 size-4 shrink-0 text-app-accent" aria-hidden="true" />
                    <span className="min-w-0 break-words">{task.title}</span>
                  </p>
                  <p className="mt-1 text-[12px] text-app-ink-muted">{formatDateLabel(task.scheduledDate)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-app-ink-muted">Chưa có dữ liệu tuần 1.</p>
        )}
      </section>
    </div>
  );
}
