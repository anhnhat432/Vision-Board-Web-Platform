interface DashboardHeroProps {
  caption: string;
  currentWeek: number | null;
  totalWeeks: number;
  displayName: string;
  lastSavedLabel: string;
}

export function DashboardHero({
  caption,
  currentWeek,
  totalWeeks,
  displayName,
}: DashboardHeroProps) {
  return (
    <header data-testid="dashboard-context-strip" className="min-w-0">
      <h1 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
        Chào {displayName}
      </h1>
      <p className="mt-2 text-[16px] text-app-ink-muted">{caption}</p>
      <span className="sr-only">
        Tuần {currentWeek ?? "--"} / {totalWeeks}
      </span>
    </header>
  );
}
