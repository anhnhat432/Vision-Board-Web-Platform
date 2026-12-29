import { CalendarDays, Check, Compass, SquareCheckBig, Target, X } from "lucide-react";
import { useEffect, useState } from "react";

import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/app/components/layout/SocialIcons";
import { BrandLogo, MamArtwork, OwlBadge } from "@/app/components/shared/MascotArtwork";
import { TwelveWeekRuler } from "@/app/components/shared/TwelveWeekVisuals";
import { Button } from "@/app/components/ui/button";

interface PublicVisitorDeferredSectionsProps {
  onStart: () => void;
  onStartIntent?: () => void;
  onReady?: () => void;
}

interface GoalPreview {
  id: string;
  chipLabel: string;
  title: string;
  subtitle: string;
  currentWeek: number;
  weekPercents: number[];
  tasks: Array<{ label: string; done?: boolean }>;
}

const FOOTER_TRUST_LINKS = [
  { label: "Trợ giúp", href: "/help" },
  { label: "Liên hệ", href: "/contact" },
  { label: "Điều khoản dịch vụ", href: "/terms" },
  { label: "Chính sách bảo mật", href: "/privacy" },
  { label: "Chính sách hoàn tiền", href: "/refund-policy" },
] as const;

const STEPS_LIST = [
  {
    icon: Compass,
    title: "Nhìn lại 8 mảng cuộc sống",
    subtitle: "Chấm điểm nhanh để thấy mảng nào cần chăm trước. Khoảng 3 phút.",
  },
  {
    icon: Target,
    title: "Viết một mục tiêu đo được",
    subtitle: "Từng câu hỏi ngắn giúp bạn chốt con số và lý do. Khoảng 5 phút.",
  },
  {
    icon: CalendarDays,
    title: "Chia thành việc mỗi tuần",
    subtitle: "Chọn 2 đến 3 việc lặp lại, xếp vào ngày bạn rảnh.",
  },
  {
    icon: SquareCheckBig,
    title: "Làm việc của hôm nay",
    subtitle: "Đánh dấu xong mỗi ngày, nhìn lại vào cuối tuần.",
  },
] as const;

const GOAL_PREVIEWS: GoalPreview[] = [
  {
    id: "reading",
    chipLabel: "Đọc sách",
    title: "Đọc 12 cuốn sách trong năm nay",
    subtitle: "Mỗi ngày đọc 20 phút buổi tối, tóm tắt 3 ý chính vào Chủ nhật.",
    currentWeek: 4,
    weekPercents: [85, 75, 90, 50],
    tasks: [
      { label: 'Đọc 30 trang "Atomic Habits"', done: true },
      { label: "Ghi 3 dòng phản tư vào nhật ký" },
      { label: "Tổng kết sách vào Chủ nhật" },
    ],
  },
  {
    id: "ielts",
    chipLabel: "IELTS 7.0",
    title: "Đạt IELTS 7.0 sau 12 tuần",
    subtitle: "Mỗi tuần học 5 buổi, làm một đề đầy đủ vào Chủ nhật.",
    currentWeek: 4,
    weekPercents: [90, 70, 80, 40],
    tasks: [
      { label: "Nghe một bài podcast 15 phút", done: true },
      { label: "Viết một đoạn Task 2" },
      { label: "Ôn 20 từ vựng" },
    ],
  },
  {
    id: "gym",
    chipLabel: "Tập gym",
    title: "Tập gym đều 3 buổi mỗi tuần",
    subtitle: "Tập Thứ 2, Thứ 4, Thứ 6 và giữ nhịp ngủ trước 23h.",
    currentWeek: 6,
    weekPercents: [100, 67, 100, 100, 67, 33],
    tasks: [
      { label: "Tập Upper Body 45 phút", done: true },
      { label: "Uống đủ 2 lít nước" },
      { label: "Đi ngủ trước 23h" },
    ],
  },
  {
    id: "portfolio",
    chipLabel: "Portfolio",
    title: "Ra mắt portfolio và nộp 20 đơn",
    subtitle: "Hoàn thiện 3 case study, gửi đơn đều đặn mỗi tuần.",
    currentWeek: 3,
    weekPercents: [64, 45, 30],
    tasks: [
      { label: "Viết case study chuyên sâu 1", done: true },
      { label: "Tùy chỉnh CV cho 2 vị trí phù hợp" },
      { label: "Luyện 3 câu hỏi phỏng vấn" },
    ],
  },
];

const BEFORE_ITEMS = [
  "Muốn sống khỏe hơn nhưng không biết bắt đầu từ đâu",
  "Viết danh sách việc rồi quên sau 2 tuần",
  "Không có ngày nào để nhìn lại",
];

const AFTER_ITEMS = [
  "Một mục tiêu đo được, xuất phát từ điều bạn muốn",
  "Mỗi tuần 2 đến 3 việc lặp lại, có mốc kiểm tra",
  "Mỗi sáng một việc rõ ràng, cuối tuần nhìn lại",
];

function HowItWorksSection() {
  return (
    <section id="how" className="dof-defer-section scroll-mt-20 bg-app-surface">
      <div className="mx-auto max-w-[1440px] px-5 py-9 lg:px-[120px] lg:py-[72px]">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.7fr] lg:gap-8">
          <h2 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
            Từ điều bạn muốn đến việc sáng nay
          </h2>

          <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
            {STEPS_LIST.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="flex items-center gap-3.5 px-4 py-3.5 lg:px-5 lg:py-[15px]">
                  <span className="shrink-0 text-app-accent" aria-hidden="true">
                    <Icon className="size-6" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-semibold text-app-ink">{step.title}</div>
                    <div className="mt-0.5 text-[14px] text-app-ink-muted">{step.subtitle}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function GoalPreviewSection() {
  const [selectedId, setSelectedId] = useState("ielts");
  const goal = GOAL_PREVIEWS.find((preview) => preview.id === selectedId) ?? GOAL_PREVIEWS[1];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    void import("@/app/utils/analytics").then(({ trackAnalyticsEvent }) => {
      trackAnalyticsEvent("landing_goal_preview_selected", { preview_id: id, source: "dashboard" });
    });
  };

  return (
    <section id="examples" className="dof-defer-section scroll-mt-20 bg-app-bg">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-9 lg:gap-8 lg:px-[120px] lg:py-[72px]">
        <h2 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Chọn một ví dụ gần với bạn
        </h2>

        <div className="flex flex-wrap gap-2">
          {GOAL_PREVIEWS.map((preview) => {
            const active = preview.id === selectedId;
            return (
              <button
                key={preview.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelect(preview.id)}
                className={`inline-flex h-10 items-center whitespace-nowrap rounded-full border px-[15px] text-[15px] font-medium transition-colors ${
                  active
                    ? "border-app-ink bg-app-ink text-app-bg"
                    : "border-app-line bg-app-surface text-app-ink hover:bg-app-bg-subtle"
                }`}
              >
                {preview.chipLabel}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="flex flex-col gap-4 rounded-[16px] border border-app-line bg-app-surface p-[18px] lg:p-6">
            <div>
              <h3 className="font-serif text-[20px] font-bold leading-[1.3] text-app-ink lg:text-[22px]">
                {goal.title}
              </h3>
              <p className="mt-1.5 text-[15px] text-app-ink-muted">{goal.subtitle}</p>
            </div>
            <TwelveWeekRuler currentWeek={goal.currentWeek} weekPercents={goal.weekPercents} variant="lite" />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <MamArtwork width={44} />
              <h3 className="text-[16px] font-semibold text-app-ink">Việc hôm nay của kế hoạch này</h3>
            </div>
            <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface divide-y divide-app-line">
              {goal.tasks.map((task) => (
                <div key={task.label} className="flex min-h-[56px] items-center gap-3.5 px-4 py-3.5 lg:px-5">
                  <span
                    aria-hidden="true"
                    className={`flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 ${
                      task.done
                        ? "border-app-accent bg-app-accent text-[var(--app-ink-on-accent)]"
                        : "border-app-ink-muted bg-transparent"
                    }`}
                  >
                    {task.done ? <Check className="size-3.5" strokeWidth={2.6} /> : null}
                  </span>
                  <span
                    className={`text-[16px] ${
                      task.done ? "font-medium text-app-ink-muted line-through" : "font-semibold text-app-ink"
                    }`}
                  >
                    {task.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CompanionsSection() {
  return (
    <section className="dof-defer-section bg-app-surface">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-9 lg:gap-8 lg:px-[120px] lg:py-[72px]">
        <h2 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Bạn không phải đi một mình
        </h2>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-16">
          <div className="flex items-center gap-4 lg:gap-7">
            <span className="sm:hidden">
              <MamArtwork width={84} title="Mầm" />
            </span>
            <span className="hidden sm:inline-flex">
              <MamArtwork width={132} title="Mầm" />
            </span>
            <div className="min-w-0">
              <h3 className="font-serif text-[20px] font-bold leading-[1.3] text-app-ink lg:text-[22px]">
                Mầm giữ nhịp cùng bạn
              </h3>
              <p className="mt-1.5 text-[15px] leading-[1.55] text-app-ink-muted">
                Mầm chào bạn mỗi ngày, mừng khi bạn xong việc và nhắc nhẹ khi bạn lệch nhịp. Muốn yên tĩnh, bạn tắt
                được chuyển động của Mầm.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 lg:gap-7">
            <span className="sm:hidden">
              <OwlBadge size={84} title="Cú" />
            </span>
            <span className="hidden sm:inline-flex">
              <OwlBadge size={132} title="Cú" />
            </span>
            <div className="min-w-0">
              <h3 className="font-serif text-[20px] font-bold leading-[1.3] text-app-ink lg:text-[22px]">
                Cú giúp bạn sắp lại tuần
              </h3>
              <p className="mt-1.5 text-[15px] leading-[1.55] text-app-ink-muted">
                Hỏi Cú để tóm tắt tuần, chọn việc ưu tiên hoặc dời lịch. Cú luôn hỏi lại trước khi đổi kế hoạch của
                bạn.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BeforeAfterSection() {
  return (
    <section id="why" className="dof-defer-section scroll-mt-20 bg-app-bg" aria-label="So sánh trước và sau">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-9 lg:gap-8 lg:px-[120px] lg:py-[72px]">
        <h2 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-app-ink lg:text-[38px]">
          Khác gì một danh sách việc?
        </h2>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="flex flex-col gap-4 rounded-[16px] border border-dashed border-app-line bg-transparent p-[18px] lg:p-6">
            <h3 className="font-serif text-[20px] font-bold leading-[1.3] text-app-ink lg:text-[22px]">
              Khi mục tiêu còn mơ hồ
            </h3>
            <div className="flex flex-col gap-3">
              {BEFORE_ITEMS.map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-[15px] text-app-ink-muted">
                  <X className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-[16px] border-2 border-app-accent bg-app-surface p-[18px] lg:p-6">
            <h3 className="font-serif text-[20px] font-bold leading-[1.3] text-app-ink lg:text-[22px]">
              Khi có kế hoạch 12 tuần
            </h3>
            <div className="flex flex-col gap-3">
              {AFTER_ITEMS.map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-[15px] text-app-ink">
                  <Check className="mt-0.5 size-5 shrink-0 text-app-accent" strokeWidth={2} aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CtaSection({ onStart, onStartIntent }: Pick<PublicVisitorDeferredSectionsProps, "onStart" | "onStartIntent">) {
  return (
    <section id="cta" className="dof-defer-section bg-[var(--app-band)] text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-9 lg:flex-row lg:items-center lg:justify-between lg:px-[120px] lg:py-[72px]">
        <div>
          <h2 className="font-serif text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-white lg:text-[38px]">
            Tuần 1 có thể bắt đầu hôm nay
          </h2>
          <p className="mt-2 text-[16px] text-[#C4DACB]">
            Gói Miễn phí đủ cho một chu kỳ 12 tuần trọn vẹn.
          </p>
        </div>
        <Button
          type="button"
          variant="lime"
          size="lg"
          onClick={onStart}
          onFocus={onStartIntent}
          onPointerDown={onStartIntent}
          onPointerEnter={onStartIntent}
          onTouchStart={onStartIntent}
          className="w-full sm:w-auto"
        >
          Tạo kế hoạch miễn phí
        </Button>
      </div>
    </section>
  );
}

function FooterSection() {
  return (
    <footer className="dof-defer-section border-t border-app-line bg-app-surface">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-5 py-7 lg:flex-row lg:items-center lg:px-[120px] lg:py-9">
        <div>
          <BrandLogo />
          <p className="mt-1.5 text-[15px] text-app-ink-muted">Lập kế hoạch 12 tuần, làm mỗi ngày một việc.</p>
        </div>

        <div className="flex flex-col items-start gap-4 lg:items-end">
          <nav
            aria-label="Liên kết pháp lý và hỗ trợ"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-medium text-app-ink"
          >
            {FOOTER_TRUST_LINKS.map((link) => (
              <a key={link.label} href={link.href} className="transition-colors hover:text-app-accent">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="https://www.tiktok.com/@dofexe201"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="dof-social-link"
            >
              <span className="sr-only">TikTok</span>
              <TikTokIcon size={16} />
            </a>
            <a
              href="https://www.instagram.com/dearourfuture"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="dof-social-link"
            >
              <span className="sr-only">Instagram</span>
              <InstagramIcon size={16} />
            </a>
            <a
              href="https://www.facebook.com/profile.php?id=61589773962146"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="dof-social-link"
            >
              <span className="sr-only">Facebook</span>
              <FacebookIcon size={16} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicVisitorDeferredSections({ onStart, onStartIntent, onReady }: PublicVisitorDeferredSectionsProps) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);

  return (
    <>
      <HowItWorksSection />
      <GoalPreviewSection />
      <CompanionsSection />
      <BeforeAfterSection />
      <CtaSection onStart={onStart} onStartIntent={onStartIntent} />
    </>
  );
}

export function PublicVisitorDeferredFooter() {
  return <FooterSection />;
}
