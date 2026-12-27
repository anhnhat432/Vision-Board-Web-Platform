import { buildCycleRailWeeks, TwelveWeekCycleRail } from "./TwelveWeekCycleRail";

interface WeeklyRailProps {
  totalWeeks: number;
  currentWeek: number;
  selectedWeek: number;
  reviews: Array<{ weekNumber: number; reviewCompleted?: boolean }>;
  getCompletion: (weekNo: number) => { completed: number; total: number; percent: number; isEmpty: boolean };
  onSelectWeek: (weekNo: number) => void;
}

export function WeeklyRail({
  totalWeeks,
  currentWeek,
  selectedWeek,
  reviews,
  getCompletion,
  onSelectWeek,
}: WeeklyRailProps) {
  const weeks = buildCycleRailWeeks({
    totalWeeks,
    currentWeek,
    reviewedWeeks: reviews.filter((review) => review.reviewCompleted).map((review) => review.weekNumber),
    scoreByWeek: Object.fromEntries(
      Array.from({ length: totalWeeks }, (_, index) => index + 1).flatMap((weekNumber) => {
        const completion = getCompletion(weekNumber);
        return completion.isEmpty ? [] : [[weekNumber, completion.percent]];
      }),
    ),
    checkpoints: [4, 8, 12].filter((weekNumber) => weekNumber <= totalWeeks),
  });

  return (
    <section
      data-testid="weekly-week-selector"
      aria-labelledby="weekly-cycle-rail-heading"
      className="rounded-card bg-[var(--app-band)] p-4 sm:p-6"
    >
      <h2 id="weekly-cycle-rail-heading" className="sr-only">
        Nhịp độ chu kỳ {totalWeeks} tuần
      </h2>
      <TwelveWeekCycleRail
        weeks={weeks}
        selectedWeek={selectedWeek}
        onSelectWeek={onSelectWeek}
        label={`Nhịp độ chu kỳ ${totalWeeks} tuần`}
        variant="band"
      />
    </section>
  );
}
