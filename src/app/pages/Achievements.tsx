import {
  Award,
  BookOpen,
  CalendarDays,
  Compass,
  Crosshair,
  Crown,
  Flame,
  Heart,
  History,
  Images,
  LockKeyhole,
  type LucideIcon,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { MamArtwork } from "@/app/components/shared/MascotArtwork";
import { TabErrorBoundary } from "@/app/components/TabErrorBoundary";
import { celebrateLarge } from "@/lib/effects/celebrate";
import { hasNewCelebrationIds } from "@/lib/effects/celebrationTriggers";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { useSyncedUserData } from "../hooks/useSyncedUserData";
import { Stoic3DCoin } from "./Achievements/components/Stoic3DCoin";

const ICON_MAP: Record<string, LucideIcon> = {
  Target,
  Trophy,
  Award,
  Crown,
  Sparkles,
  BookOpen,
  Flame,
  Compass,
  Crosshair,
  CalendarDays,
  History,
  Heart,
  Images,
};

const ACHIEVEMENT_COPY: Record<string, { title: string; description: string; icon: keyof typeof ICON_MAP }> = {
  "First Step": {
    title: "Bước đầu tiên",
    description: "Tạo mục tiêu đầu tiên",
    icon: "Target",
  },
  "Goal Setter": {
    title: "Người đặt mục tiêu",
    description: "Tạo 5 mục tiêu",
    icon: "Trophy",
  },
  Achiever: {
    title: "Người hoàn thành",
    description: "Hoàn thành mục tiêu đầu tiên",
    icon: "Award",
  },
  "Master Achiever": {
    title: "Bậc thầy hoàn thành",
    description: "Hoàn thành 5 mục tiêu",
    icon: "Crown",
  },
  Visionary: {
    title: "Người có tầm nhìn",
    description: "Tạo vision board đầu tiên",
    icon: "Images",
  },
  "Reflective Mind": {
    title: "Người hay nhìn lại",
    description: "Viết nhật ký nhìn lại đầu tiên",
    icon: "BookOpen",
  },
  Dedicated: {
    title: "Bền bỉ",
    description: "Viết nhật ký nhìn lại 30 ngày liền",
    icon: "Flame",
  },
};

const ACHIEVEMENT_ORDER = Object.keys(ACHIEVEMENT_COPY);

type AchievementCard = {
  id: string;
  key: string;
  title: string;
  description: string;
  icon: keyof typeof ICON_MAP;
  unlocked: boolean;
  earnedAt?: string;
};

function getIconKey(icon: string): keyof typeof ICON_MAP {
  return icon in ICON_MAP ? (icon as keyof typeof ICON_MAP) : "Trophy";
}

function formatAchievementDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("vi-VN");
}

export function Achievements() {
  return (
    <TabErrorBoundary fallbackTitle="Trang Thành tựu gặp lỗi">
      <AchievementsContent />
    </TabErrorBoundary>
  );
}

function AchievementsContent() {
  const navigate = useNavigate();
  const { userData } = useSyncedUserData();
  const seenAchievementIdsRef = useRef<Set<string> | null>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<AchievementCard | null>(null);

  const sortedAchievements = useMemo(() => {
    if (!userData) return [];
    return [...userData.achievements]
      .filter((achievement) => Boolean(achievement.earnedAt))
      .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime());
  }, [userData]);

  const achievementCards = useMemo<AchievementCard[]>(() => {
    const unlockedByTitle = new Map(sortedAchievements.map((achievement) => [achievement.title, achievement]));

    const knownCards = ACHIEVEMENT_ORDER.map((key) => {
      const copy = ACHIEVEMENT_COPY[key];
      const unlocked = unlockedByTitle.get(key);

      return {
        id: unlocked?.id ?? key,
        key,
        title: copy.title,
        description: copy.description,
        icon: copy.icon,
        unlocked: Boolean(unlocked),
        earnedAt: unlocked?.earnedAt,
      };
    });

    const customUnlockedCards = sortedAchievements
      .filter((achievement) => !ACHIEVEMENT_COPY[achievement.title])
      .map((achievement) => ({
        id: achievement.id,
        key: achievement.id,
        title: achievement.title,
        description: achievement.description,
        icon: getIconKey(achievement.icon),
        unlocked: true,
        earnedAt: achievement.earnedAt,
      }));

    return [...knownCards, ...customUnlockedCards];
  }, [sortedAchievements]);

  useEffect(() => {
    if (!userData) return;

    const currentIds = new Set(userData.achievements.map((achievement) => achievement.id));
    if (hasNewCelebrationIds(seenAchievementIdsRef.current, currentIds)) {
      celebrateLarge();
    }
    seenAchievementIdsRef.current = currentIds;
  }, [userData]);

  if (!userData) return <AchievementsSkeleton />;

  const unlockedCards = achievementCards.filter((item) => item.unlocked);
  const lockedCards = achievementCards.filter((item) => !item.unlocked);
  const totalCount = achievementCards.length;
  const unlockedCount = unlockedCards.length;
  const remainingCount = lockedCards.length;
  const latestUnlocked =
    [...unlockedCards]
      .filter((item) => item.earnedAt)
      .sort((a, b) => new Date(b.earnedAt ?? 0).getTime() - new Date(a.earnedAt ?? 0).getTime())[0] ??
    unlockedCards[0] ??
    null;

  return (
    <div className="mx-auto flex w-full max-w-[1192px] min-w-0 flex-col gap-6 px-5 pb-12 pt-5 lg:gap-7 lg:px-12 lg:pb-16 lg:pt-8">
      <h1 className="font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.02em] text-app-ink lg:text-[38px]">
        Thành tựu
      </h1>

      {/* Dark green band with Mầm matching mockup 34 */}
      <section
        aria-label="Tổng quan thành tựu"
        className="flex flex-row items-center gap-4 rounded-card bg-[var(--app-band)] p-5 text-white sm:gap-6 sm:p-7"
      >
        <span className="shrink-0 sm:hidden">
          <MamArtwork width={64} title="Mầm" />
        </span>
        <span className="hidden shrink-0 sm:block">
          <MamArtwork width={92} title="Mầm" />
        </span>
        <div className="min-w-0 space-y-1.5">
          {latestUnlocked ? (
            <>
              <h2 className="font-serif text-[20px] font-bold leading-snug text-white sm:text-[26px]">
                Một mốc nhỏ đã sáng lên
              </h2>
              <p className="text-[14px] leading-relaxed text-[#C4DACB] sm:text-[15px]">
                Bạn vừa mở “{latestUnlocked.title}”.{" "}
                {remainingCount > 0 ? `Còn ${remainingCount} huy hiệu đang chờ.` : "Bạn đã mở hết các huy hiệu."}
              </p>
            </>
          ) : (
            <>
              <h2 className="font-serif text-[20px] font-bold leading-snug text-white sm:text-[26px]">
                Hành trình thành tựu bắt đầu từ bước đầu tiên
              </h2>
              <p className="text-[14px] leading-relaxed text-[#C4DACB] sm:text-[15px]">
                Tạo mục tiêu hoặc viết nhật ký đầu tiên để mở khóa huy hiệu đầu tiên.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  className="bg-[var(--app-highlight)] text-app-band hover:bg-[var(--app-highlight)]/90"
                  onClick={() => navigate("/goals")}
                >
                  Tạo mục tiêu
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-white/25 bg-transparent text-white hover:bg-white/10"
                  onClick={() => navigate("/journal")}
                >
                  Viết nhật ký
                </Button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Unlocked achievements section */}
      {unlockedCards.length > 0 ? (
        <section aria-labelledby="achievements-unlocked-heading" className="space-y-3">
          <div>
            <h2 id="achievements-unlocked-heading" className="font-serif text-[20px] font-bold text-app-ink">
              Đã đạt
            </h2>
            <p className="mt-0.5 text-[14px] text-app-ink-muted">
              {unlockedCount} trên {totalCount} huy hiệu
            </p>
          </div>

          {/* Mobile: flat divided list matching mockup 34 mobile */}
          <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface sm:hidden">
            {unlockedCards.map((achievement) => {
              const Icon = ICON_MAP[achievement.icon] ?? Trophy;
              return (
                <button
                  key={achievement.key}
                  type="button"
                  onClick={() => setSelectedAchievement(achievement)}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-app-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent/40"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--app-highlight)] text-app-band"
                  >
                    <Icon className="size-5" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-app-ink">{achievement.title}</span>
                    <span className="mt-0.5 block text-[13px] text-app-ink-muted">{achievement.description}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop/Tablet: 3-col grid matching mockup 34 web */}
          <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
            {unlockedCards.map((achievement) => {
              const Icon = ICON_MAP[achievement.icon] ?? Trophy;
              const dateStr = achievement.earnedAt ? formatAchievementDate(achievement.earnedAt) : "";
              return (
                <button
                  key={achievement.key}
                  type="button"
                  onClick={() => setSelectedAchievement(achievement)}
                  className="flex items-center gap-3.5 rounded-card border border-app-line bg-app-surface p-[18px] text-left transition-colors hover:border-app-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/40"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-[var(--app-highlight)] text-app-band"
                  >
                    <Icon className="size-6" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-[16px] font-bold leading-snug text-app-ink">
                      {achievement.title}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-app-ink-muted">{achievement.description}</span>
                    {dateStr ? (
                      <span className="mt-1 block text-[12px] text-app-ink-muted tabular-nums">{dateStr}</span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Locked achievements section */}
      {lockedCards.length > 0 ? (
        <section aria-labelledby="achievements-locked-heading" className="space-y-3">
          <h2 id="achievements-locked-heading" className="font-serif text-[20px] font-bold text-app-ink">
            Đang chờ bạn
          </h2>
          <div className="divide-y divide-app-line overflow-hidden rounded-card border border-app-line bg-app-surface">
            {lockedCards.map((achievement) => {
              const Icon = ICON_MAP[achievement.icon] ?? Trophy;
              return (
                <div key={achievement.key} className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5 sm:py-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-app-bg-subtle text-app-ink-muted sm:size-[52px]"
                    >
                      <Icon className="size-5 sm:size-6" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-app-ink">{achievement.title}</p>
                      <p className="mt-0.5 text-[13px] text-app-ink-muted">{achievement.description}</p>
                    </div>
                  </div>
                  <LockKeyhole className="size-5 shrink-0 text-app-ink-muted" aria-label="Đang khóa" />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {selectedAchievement ? (
        <Stoic3DCoin achievement={selectedAchievement} onClose={() => setSelectedAchievement(null)} />
      ) : null}
    </div>
  );
}

function AchievementsSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-[1192px] flex-col gap-6 px-5 pb-12 pt-5 lg:px-12 lg:pt-8"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Đang tải thành tựu...</span>
      <Skeleton className="h-10 w-44 rounded-control bg-app-line/60" />
      <Skeleton className="h-32 rounded-card bg-app-line/40" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <Skeleton key={index} className="h-24 rounded-card bg-app-line/30" />
        ))}
      </div>
    </div>
  );
}
