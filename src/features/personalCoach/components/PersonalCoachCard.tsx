import type { CoachRecommendation, PersonalCoachContext } from "@shared/personalCoachSchema";
import { ChevronDown, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { OwlBadge } from "@/app/components/shared/MascotArtwork";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/app/components/ui/collapsible";
import { usePersonalCoach, type PersonalCoachState } from "../hooks/usePersonalCoach";

interface PersonalCoachCardProps {
  context: PersonalCoachContext | null;
  setupHref: string;
}

interface CoachActionLink {
  href: string;
  label: string;
}

function getActionLink(action: CoachRecommendation["primaryAction"]): CoachActionLink | null {
  switch (action.type) {
    case "open_task":
      return { href: "/12-week-system?tab=today", label: "Mở trong Today" };
    case "open_today":
      return { href: "/12-week-system?tab=today", label: "Mở Today" };
    case "open_week_review":
      return { href: "/12-week-system?tab=week", label: "Review tuần" };
    case "open_week_plan":
      return { href: "/12-week-system?tab=week", label: "Xem kế hoạch tuần" };
    case "none":
      return null;
  }
}

function getFallbackBadge(state: PersonalCoachState): { label: string; variant: "neutral" | "warning" } | null {
  switch (state.status) {
    case "offline":
      return { label: "Ngoại tuyến", variant: "neutral" };
    case "rate_limited":
      return { label: "Tạm giới hạn", variant: "warning" };
    case "error":
      return { label: "Gợi ý dự phòng", variant: "neutral" };
    default:
      return null;
  }
}

function getStateMessage(state: PersonalCoachState): string | null {
  switch (state.status) {
    case "loading":
      return "Coach đang làm mới gợi ý. Bạn vẫn có thể tiếp tục với đề xuất hiện tại.";
    case "offline":
      return "Đang dùng gợi ý từ kế hoạch trên thiết bị.";
    case "rate_limited":
      return "Lượt gợi ý đang tạm giới hạn.";
    case "error":
      return "Chưa tạo được gợi ý mới. Kế hoạch của bạn vẫn hoạt động bình thường.";
    case "idle":
    case "ready":
      return null;
  }
}

export function PersonalCoachCard({ context, setupHref }: PersonalCoachCardProps) {
  const { state, retry, isRetrying } = usePersonalCoach(context);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  if (!context || state.status === "idle") {
    return (
      <section
        data-testid="personal-coach-card"
        className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6"
        aria-labelledby="personal-coach-empty-title"
      >
        <div className="flex items-start gap-3.5">
          <OwlBadge size={48} title="Cú" />
          <div className="min-w-0 flex-1">
            <h3 id="personal-coach-empty-title" className="text-[16px] font-semibold text-app-ink">
              Coach cần một mục tiêu 12 tuần
            </h3>
            <p className="mt-0.5 text-[15px] leading-normal text-app-ink-muted">
              Bạn chưa có chu kỳ 12 tuần đang hoạt động. Thiết lập xong, Cú sẽ tóm tắt tuần và gợi ý việc ưu tiên mỗi
              ngày.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <Link to={setupHref}>Tiếp tục thiết lập</Link>
          </Button>
        </div>
      </section>
    );
  }

  const recommendation = state.recommendation;
  const action = getActionLink(recommendation.primaryAction);
  const fallbackBadge = getFallbackBadge(state);
  const stateMessage = getStateMessage(state);
  const canRetry = state.status === "offline" || state.status === "rate_limited" || state.status === "error";

  return (
    <section
      data-testid="personal-coach-card"
      className="flex flex-col gap-4 rounded-card border border-app-line bg-app-surface p-[18px] lg:p-6"
      aria-labelledby="personal-coach-title"
    >
      <div className="flex items-start gap-3.5">
        <OwlBadge size={48} title="Cú" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="personal-coach-title" className="text-[16px] font-semibold text-app-ink">
              Cú
            </h3>
            {fallbackBadge ? <Badge variant={fallbackBadge.variant}>{fallbackBadge.label}</Badge> : null}
          </div>
          <p className="mt-0.5 text-[15px] leading-normal text-app-ink">{recommendation.recommendation}</p>
          {recommendation.caution ? (
            <p className="mt-1.5 text-[13px] font-medium text-app-status-warning">{recommendation.caution}</p>
          ) : null}
          {stateMessage ? (
            <p role={state.status === "loading" ? "status" : undefined} className="mt-1 text-[13px] text-app-ink-muted">
              {stateMessage}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {action ? (
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <Link to={action.href}>{action.label}</Link>
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setDismissed(true)}
          className="border-0 bg-transparent text-app-accent hover:bg-app-accent-soft/60"
        >
          Để sau
        </Button>
        {canRetry ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={retry}
            disabled={isRetrying}
            aria-label="Thử lại gợi ý Coach"
          >
            <RefreshCw className={`size-3.5 ${isRetrying ? "animate-spin" : ""}`} aria-hidden="true" />
            Thử lại
          </Button>
        ) : null}
      </div>

      {recommendation.rationale.length > 0 ? (
        <Collapsible>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="group inline-flex items-center gap-1 text-[13px] font-semibold text-app-ink-muted hover:text-app-ink"
            >
              Vì sao?
              <ChevronDown
                className="size-3.5 transition-transform group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-2 space-y-1.5 border-l-2 border-app-line pl-3 text-[14px] text-app-ink-muted">
              {recommendation.rationale.slice(0, 3).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </section>
  );
}
