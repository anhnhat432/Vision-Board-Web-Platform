import { Link } from "react-router";
import { Button } from "@/app/components/ui/button";

interface LifeBalanceRow {
  label: string;
  score: number;
}

interface BalanceCardProps {
  rows: LifeBalanceRow[];
}

function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(10, Math.round(score)));
}

export function BalanceCard({ rows }: BalanceCardProps) {
  return (
    <section
      className="flex flex-col gap-4 rounded-[16px] border border-app-line bg-app-surface p-[18px] lg:p-6"
      aria-labelledby="dashboard-balance-title"
    >
      <h2
        id="dashboard-balance-title"
        className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]"
      >
        Cân bằng cuộc sống
      </h2>

      <div className="flex flex-col gap-3.5">
        {rows.map((row) => {
          const score = clampScore(row.score);
          const isLow = score < 6;

          return (
            <div key={row.label} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[15px]">
                <span className="text-app-ink">{row.label}</span>
                <strong className="font-semibold tabular-nums text-app-ink">{score}/10</strong>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-[4px] bg-app-line" aria-hidden="true">
                <div
                  className="h-full rounded-[4px] transition-all duration-300"
                  style={{
                    width: `${score * 10}%`,
                    backgroundColor: isLow ? "#D98A1F" : "var(--app-accent)",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <Button variant="outline" size="sm" asChild className="w-full">
        <Link to="/life-balance">Xem đủ 8 mảng</Link>
      </Button>
    </section>
  );
}
