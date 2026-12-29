import { ChevronRight, Feather, Map as MapIcon, Sprout } from "lucide-react";

import type { RescueModeStatus, RescueSuggestion, RescueSuggestionId } from "@/features/plan12week/logic";
import { getRescueActionSuggestion, getRescueModeMessage } from "@/features/plan12week/logic";

import { Button } from "../ui/button";

interface TwelveWeekRescueNudgeProps {
  status: RescueModeStatus;
  variant?: "today" | "week";
  onPickTinyTask?: () => void;
  onQuickCheckIn?: () => void;
  onReducePlan?: () => void;
  onReviewPlan?: () => void;
  onOpenWeekTab?: () => void;
}

function getCallbackForSuggestion(id: RescueSuggestionId, props: TwelveWeekRescueNudgeProps): (() => void) | undefined {
  switch (id) {
    case "pick-one-tiny-task":
      return props.onPickTinyTask;
    case "quick-check-in":
      return props.onQuickCheckIn;
    case "reduce-week-load":
      return props.onReducePlan ?? props.onOpenWeekTab;
    case "review-plan":
      return props.onReviewPlan ?? props.onOpenWeekTab;
    case "reschedule-non-core":
      return props.onOpenWeekTab;
    default:
      return undefined;
  }
}

function getIconForSuggestion(id: RescueSuggestionId) {
  switch (id) {
    case "pick-one-tiny-task":
      return Sprout;
    case "reduce-week-load":
    case "reschedule-non-core":
      return Feather;
    default:
      return MapIcon;
  }
}

export function TwelveWeekRescueNudge(props: TwelveWeekRescueNudgeProps) {
  const { status, variant = "today" } = props;

  if (status.severity === "none" || status.triggers.length === 0) {
    return null;
  }

  const message = getRescueModeMessage(status);
  const suggestions = getRescueActionSuggestion(status);

  return (
    <section
      data-testid={variant === "today" ? "today-rescue-nudge" : "week-rescue-nudge"}
      data-rescue-severity={status.severity}
      className="flex flex-col gap-3.5"
    >
      <div>
        <h2 className="font-serif text-[20px] font-bold leading-snug tracking-[-0.01em] text-app-ink lg:text-[22px]">
          Cứu nhịp nhẹ
        </h2>
        <p className="mt-0.5 text-[15px] text-app-ink-muted">{message.subtext || message.headline}</p>
      </div>

      {suggestions.length > 0 ? (
        <ul
          data-testid={variant === "today" ? "today-rescue-suggestions" : "week-rescue-suggestions"}
          className="overflow-hidden rounded-card border border-app-line bg-app-surface divide-y divide-app-line"
        >
          {suggestions.map((suggestion: RescueSuggestion) => {
            const callback = getCallbackForSuggestion(suggestion.id, props);
            const Icon = getIconForSuggestion(suggestion.id);

            return (
              <li
                key={suggestion.id}
                data-suggestion-id={suggestion.id}
                className="flex min-h-[56px] items-center gap-3.5 px-4 py-3.5 lg:px-5 lg:py-[15px]"
              >
                <span className="shrink-0 text-app-accent" aria-hidden="true">
                  <Icon className="size-[22px]" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[16px] font-semibold text-app-ink">{suggestion.title}</div>
                  <div className="mt-0.5 text-[14px] text-app-ink-muted">{suggestion.hint}</div>
                </div>
                {callback ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={callback}
                      aria-label={`Làm: ${suggestion.title}`}
                      className="hidden shrink-0 sm:inline-flex"
                    >
                      Làm
                    </Button>
                    <button
                      type="button"
                      onClick={callback}
                      aria-label={`Làm: ${suggestion.title}`}
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg text-app-ink-muted hover:bg-app-bg-subtle sm:hidden"
                    >
                      <ChevronRight className="size-5" aria-hidden="true" />
                    </button>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
