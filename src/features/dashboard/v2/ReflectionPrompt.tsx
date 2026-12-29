import { Link } from "react-router";

interface ReflectionPromptProps {
  currentWeek: number | null;
  reviewHref: string;
}

export function ReflectionPrompt({ currentWeek, reviewHref }: ReflectionPromptProps) {
  return (
    <section
      className="rounded-card border border-app-line bg-app-surface p-5 md:p-6"
      aria-labelledby="dashboard-reflection-title"
    >
      <span className="inline-flex rounded-full bg-app-accent-soft px-3 py-1 text-xs font-semibold text-app-accent">
        Đến lúc nhìn lại tuần
      </span>
      <h2
        id="dashboard-reflection-title"
        className="mt-4 font-serif text-xl font-bold leading-7 text-app-ink"
      >
        Tuần {currentWeek ?? "--"} vừa qua, đâu là khoảnh khắc làm bạn tự hào nhất?
      </h2>
      <Link
        to={reviewHref}
        className="mt-5 inline-flex min-h-10 items-center rounded-control bg-app-accent px-4 py-2 text-sm font-semibold text-[var(--app-ink-on-accent)] transition-colors duration-150 hover:bg-app-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/35"
      >
        Mở đánh giá tuần →
      </Link>
    </section>
  );
}
